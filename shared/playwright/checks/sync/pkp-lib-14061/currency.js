// PR review of the Composer update into stable-3_5_0 (see crawl.js): sokil/php-isocodes 4.2.1 -> 4.4.0
// drops the retired ISO 4217 codes ANG, BGN, CUC, HRK, SLL and ZWL from Locale::getCurrencies().
// What a journal that charges in one of them meets after the update. OJS, 3.5 dataset fleet:
//
//   PHASE=setup   (base lock installed) the manager sets the journal's currency to Bulgarian Lev
//                 (Distribution > Payments) and creates a subscription type priced in it
//   PHASE=forms (PR heads, after observe) the subscription type form: a new type's default, an
//                 empty Save, a current currency kept on edit, the retired one moved to EUR
//   PHASE=observe (PR heads)            the Payments tab, its Save, the subscription types list, the
//                 public subscriptions page and the subscription type's own Save
//
//   CU_PHASE=setup PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=cu-3_5-ds PROBE_AGENT=currency node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-14061/currency.js
const {forEachApp, launch, signIn, record, shot, idle, sql} = require('../../../probe');

const PHASE = process.env.CU_PHASE || 'observe';
const TYPE_NAME = 'Probe lev subscription';

forEachApp(async (app) => {
    const facts = {phase: PHASE};
    const {page, close} = await launch(app);
    const C = app.contextPath;
    const paymentsTab = async () => {
        await page.goto(app.url(`/index.php/${C}/management/settings/distribution`));
        await idle(page);
        await page.locator('#payments-button').click();
        const form = page.locator('[id="payments"] form');
        await form.waitFor();
        return form;
    };
    const typesTab = async () => {
        await page.goto(app.url(`/index.php/${C}/payments`));
        await idle(page);
        await page.getByRole('tab', {name: 'Subscription Types'}).or(page.getByRole('link', {name: 'Subscription Types', exact: true})).first().click();
        await page.locator('#subscriptionTypesGridContainer table, [id^="component-grid-subscriptions-subscriptiontypesgrid"]').first().waitFor();
        await page.waitForTimeout(1000);
    };
    try {
        await signIn(page, 'admin');
        if (PHASE === 'setup' && sql(app, `select setting_value from journal_settings where setting_name = 'currency'`) !== 'BGN') {
            const form = await paymentsTab();
            const enable = form.getByLabel(/Payments will be enabled/i);
            if (!(await enable.isChecked())) await enable.check();
            await form.locator('select[name="currency"]').selectOption('BGN');
            await form.getByRole('button', {name: 'Save'}).click();
            await page.waitForTimeout(2500);
            facts.paymentsSaved = (await form.innerText()).slice(0, 200);
            facts.storedCurrency = sql(app, `select setting_value from journal_settings where setting_name = 'currency'`);
        }
        if (PHASE === 'setup') {
            // A subscription type priced in leva, through Payments > Subscription Types.
            await typesTab();
            await page.getByRole('link', {name: /Create New Subscription Type/i}).first().click();
            const modal = page.locator('form#subscriptionTypeForm');
            await modal.waitFor();
            await modal.locator('input[name^="name"]').first().fill(TYPE_NAME);
            await modal.locator('input[name="cost"]').fill('25');
            await modal.locator('select[name="currency"]').selectOption('BGN');
            await modal.locator('input[name="duration"]').fill('12').catch(() => {});
            await modal.locator('select[name="format"]').selectOption({index: 1}).catch(() => {});
            await modal.locator('input[name="institutional"]').first().check().catch(() => {});
            await modal.getByRole('button', {name: /Save|OK/}).first().click();
            await page.waitForTimeout(2500);
            facts.storedType = sql(app, `select type_id, cost, currency_code_alpha from subscription_types`);
            await shot(page, 'setup-types');
        } else if (PHASE === 'forms') {
            // The subscription type form itself: a new type's default, an empty Save, a type in a
            // current currency edited and saved unchanged, and the retired-currency type moved to EUR.
            const openNew = async () => {
                await typesTab();
                await page.getByRole('link', {name: /Create New Subscription Type/i}).first().click();
                const m = page.locator('form#subscriptionTypeForm');
                await m.waitFor();
                return m;
            };
            const openEdit = async (name) => {
                await typesTab();
                const row = page.locator('tr').filter({hasText: name}).first();
                await row.locator('a.show_extras').first().click();
                await row.locator('xpath=following-sibling::tr[1]').locator('a.pkp_linkaction_edit').first().click();
                const m = page.locator('form#subscriptionTypeForm');
                await m.waitFor();
                return m;
            };
            const selected = (m) => m.locator('select[name="currency"]').evaluate((s) => ({value: s.value, text: s.selectedIndex >= 0 ? s.options[s.selectedIndex].text : null, first: s.options[0].value + '|' + s.options[0].text, count: s.options.length}));
            const errors = async (m) => (await m.innerText().catch(() => '(window closed)')).split('\n').filter((l) => /currenc|valid|error|required/i.test(l));
            let m = await openNew();
            facts.newDefault = await selected(m);
            await m.locator('input[name^="name"]').first().fill('Probe euro subscription');
            await m.locator('input[name="cost"]').fill('30');
            await m.locator('input[name="duration"]').fill('12').catch(() => {});
            await m.locator('select[name="format"]').selectOption({index: 1}).catch(() => {});
            await m.getByRole('button', {name: /Save|OK/}).first().click();
            await page.waitForTimeout(2500);
            facts.newSaveWithoutCurrency = await errors(m);
            facts.typesAfterEmptySave = sql(app, `select count(*) from subscription_types`);
            await shot(page, 'forms-new-empty');
            await m.locator('select[name="currency"]').selectOption('EUR');
            await m.getByRole('button', {name: /Save|OK/}).first().click();
            await page.waitForTimeout(2500);
            facts.newSavedEUR = sql(app, `select type_id, cost, currency_code_alpha from subscription_types order by type_id`);
            m = await openEdit('Probe euro subscription');
            facts.editEURPreselected = await selected(m);
            await m.getByRole('button', {name: /Save|OK/}).first().click();
            await page.waitForTimeout(2500);
            facts.editEURAfterSave = await errors(m);
            facts.eurAfterUnchangedSave = sql(app, `select type_id, cost, currency_code_alpha from subscription_types order by type_id`);
            m = await openEdit(TYPE_NAME);
            facts.editLevPreselected = await selected(m);
            await m.locator('select[name="currency"]').selectOption('EUR');
            await m.getByRole('button', {name: /Save|OK/}).first().click();
            await page.waitForTimeout(2500);
            facts.levMovedToEUR = sql(app, `select type_id, cost, currency_code_alpha from subscription_types order by type_id`);
            await typesTab();
            facts.typesGrid = (await page.locator('main, body').first().innerText()).split('\n').filter((l) => /lev|euro|Probe|EUR|BGN|currency/i.test(l));
            await shot(page, 'forms-types');
        } else {
            const form = await paymentsTab();
            const select = form.locator('select[name="currency"]');
            facts.currencySelect = {
                value: await select.inputValue(),
                selectedText: await select.evaluate((s) => s.selectedIndex >= 0 ? s.options[s.selectedIndex].text : '(nothing selected)'),
                hasBGN: await select.locator('option[value="BGN"]').count(),
            };
            await form.getByRole('button', {name: 'Save'}).click();
            await page.waitForTimeout(2500);
            facts.paymentsAfterSave = (await form.innerText()).slice(0, 800);
            facts.storedCurrency = sql(app, `select setting_value from journal_settings where setting_name = 'currency'`);
            await shot(page, 'observe-payments');
            await typesTab();
            await page.waitForTimeout(1500);
            facts.typesGrid = (await page.locator('main, body').first().innerText()).split('\n').filter((l) => /lev|Probe|BGN|currency/i.test(l));
            await shot(page, 'observe-types');
            // The type select of a new individual subscription (getSummaryString()).
            try {
                await page.goto(app.url(`/index.php/${C}/payments`));
                await idle(page);
                await page.getByRole('tab', {name: 'Individual Subscriptions'}).or(page.getByRole('link', {name: 'Individual Subscriptions', exact: true})).first().click();
                await page.waitForTimeout(1500);
                await page.getByRole('link', {name: /Create New Subscription/i}).first().click();
                const sub = page.locator('select[name="typeId"]');
                await sub.waitFor({timeout: 15000});
                facts.subscriptionTypeOptions = await sub.locator('option').allInnerTexts();
                await shot(page, 'observe-subscription-form');
                await page.keyboard.press('Escape');
            } catch (e) {
                facts.subscriptionTypeOptions = 'not read: ' + String(e.message || e).split('\n')[0];
            }
            // Edit the type and save it unchanged.
            await typesTab();
            const row = page.locator('tr').filter({hasText: TYPE_NAME}).first();
            await row.locator('a.show_extras').first().click();
            await page.locator('a.pkp_linkaction_edit[id*="subscriptiontypesgrid-row"]').first().click();
            const modal = page.locator('form#subscriptionTypeForm');
            await modal.waitFor();
            facts.editCurrency = await modal.locator('select[name="currency"]').evaluate((s) => ({value: s.value, text: s.selectedIndex >= 0 ? s.options[s.selectedIndex].text : null}));
            await modal.getByRole('button', {name: /Save|OK/}).first().click();
            await page.waitForTimeout(2500);
            facts.editAfterSave = (await modal.innerText().catch(() => '(window closed)')).split('\n').filter((l) => /currenc|valid|error/i.test(l));
            facts.storedTypeAfterEdit = sql(app, `select type_id, cost, currency_code_alpha from subscription_types where type_id = 1`);
            await shot(page, 'observe-edit');
            // The public side, signed in or not alike.
            await page.goto(app.url(`/index.php/${C}/about/subscriptions`));
            await idle(page);
            facts.publicSubscriptions = (await page.locator('main, .page, body').first().innerText()).split('\n').filter((l) => /lev|Probe|25|currency/i.test(l));
            await shot(page, 'observe-public');
        }
    } catch (e) {
        facts.error = String(e.message || e).split('\n').slice(0, 3).join(' ');
        await shot(page, `error-${PHASE}`).catch(() => {});
    } finally {
        record(`currency-${PHASE}`, facts);
        await close();
    }
});
