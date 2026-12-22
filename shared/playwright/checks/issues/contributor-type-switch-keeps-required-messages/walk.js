// Issue report docs/issues/U41-A34-contributor-type-switch-keeps-required-messages.md (U41 A34): after a
// refused save in "Add Contributor", choosing another Contributor Type keeps "This field is required."
// under fields the new type does not require, and "Save" stays greyed out until each is typed into.
//
// Takes the report's Steps through the screens on a dataset fleet freshly reset to PKP's default test
// dataset, as the dataset's editor `dbarnes`. The kit builds nothing. Records; asserts nothing.
//
// Modes (first argument):
//   steps (default)  the Steps: "Organization", "Anonymous", then the control ("Anonymous" chosen first).
//                    With a fix in, "Save" is enabled at once and the typing step is left out.
//   nb               what a fix must leave alone (runs alone): messages under fields the new type still
//                    requires, a refused address under Email, one field typed into, the requirement on the
//                    way back to "Person", and a form without conditions (Settings › Journal › "Contact").
//   edit             the same type change in "Edit" of the submission's own contributor, whose email and country
//                    are emptied first; then the way round and "Save".
//   look             the "Add Contributor" form's required fields only (3.5, which has no Contributor Type).
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/contributor-type-switch-keeps-required-messages/walk.js [steps|nb|edit]
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 in front, the line's feature, PROBE_RUN=r35, mode look.
// Fix trial:    PROBE_RUN=fix (steps), nb-in / nb-out (nb), with fix.diff applied or not.
// Facts: .reports/<feature>/<id>/a34-facts-<mode>[-<run>]-<app>.json
const {forEachApp, launch, signIn, screen, shot, record, idle} = require('../../../probe');
const L = require('./lib');

const mode = process.argv[2] || 'steps';

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    const facts = {};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${L.flat(JSON.stringify(v), 1200)}`);
    };
    const {page, close} = await launch(app);
    const failures = [];
    page.on('pageerror', (e) => failures.push(L.flat(e.message, 200)));
    page.on('response', (r) => r.status() >= 500 && failures.push(`${r.status()} ${r.request().method()} ${r.url()}`));
    const group = app.name === 'ops' ? 'Preprint' : 'Publication';
    const wf = new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: group}});
    const keep = async (name) => {
        record(`a34-${name}`, await screen(page));
        await shot(page, `a34-${name}`);
    };
    const field = (dlg, name) => dlg.locator(`[name="${name}"]`).first();
    const author = (dlg) => dlg.getByRole('checkbox', {name: 'Author', exact: true});

    try {
        // steps 1-2
        await signIn(page, 'dbarnes');
        fact('2 Contributors page', await L.openContributors(wf, page, L.SUBMISSION[app.name]));
        fact('2 list', await L.listRows(wf));

        if (mode === 'look') {
            const dlg = await L.openAdd(page, wf);
            fact('form', await L.readForm(dlg));
            fact('Contributor Type choices', await dlg.locator('input[name="contributorType"]').count());
            fact('save with nothing typed', await L.save(page, dlg));
            fact('after', await L.readForm(dlg));
            await keep('look');
            return;
        }

        if (mode === 'edit') {
            await wf.dialog().locator('li.listPanel__item').first().getByRole('button', {name: /^Edit/}).click();
            const dlg = page.getByRole('dialog', {name: 'Edit', exact: true});
            await dlg.locator('input[name="email"]').waitFor({timeout: L.T});
            await idle(page);
            await L.sleep(500);
            fact('edit opened', await L.readForm(dlg));
            await field(dlg, 'email').fill('');
            await field(dlg, 'country').selectOption({index: 0});
            fact('edit save, both emptied', await L.save(page, dlg));
            fact('edit Person', await L.readForm(dlg));
            await L.chooseType(dlg, 'Anonymous');
            fact('edit Anonymous', await L.readForm(dlg));
            await keep('edit');
            const press = await L.save(page, dlg);
            fact('edit save', press);
            if (press.disabled) {
                await L.touchEmail(dlg);
                await L.touchCountry(dlg);
                fact('edit both typed or picked and emptied', await L.readForm(dlg));
                fact('edit save after it', await L.save(page, dlg));
            }
            fact('edit list', await L.listRows(wf));
            return;
        }

        if (mode === 'nb') {
            // every field empty: what each type keeps
            let dlg = await L.openAdd(page, wf);
            fact('nb1 save, all empty', await L.save(page, dlg));
            fact('nb1 Person', await L.readForm(dlg));
            await field(dlg, 'givenName-en').fill('Kit u41h');
            await L.sleep(300);
            fact('nb1 Given Name typed', await L.readForm(dlg));
            await L.chooseType(dlg, 'Organization or group');
            fact('nb1 Organization or group', await L.readForm(dlg));
            await L.chooseType(dlg, 'Anonymous');
            fact('nb1 Anonymous', await L.readForm(dlg));
            await author(dlg).check();
            await L.sleep(300);
            fact('nb1 Anonymous, Author ticked', await L.readForm(dlg));
            await L.chooseType(dlg, 'Person');
            fact('nb1 back on Person', await L.readForm(dlg));
            fact('nb1 save on Person', await L.save(page, dlg));
            fact('nb1 Person after it', await L.readForm(dlg));
            await L.closeForm(page, dlg);
            // an address the server refuses keeps its message
            dlg = await L.openAdd(page, wf);
            await field(dlg, 'givenName-en').fill('Kit u41h');
            await field(dlg, 'email').fill('not-an-address');
            await field(dlg, 'country').selectOption({label: 'Canada'});
            await author(dlg).check();
            fact('nb2 save, refused address', await L.save(page, dlg));
            fact('nb2 Person', await L.readForm(dlg));
            await L.chooseType(dlg, 'Anonymous');
            fact('nb2 Anonymous', await L.readForm(dlg));
            await L.closeForm(page, dlg);
            // a form without conditions
            await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/context`));
            await idle(page);
            await page.locator('#contact-button').click();
            const form = page.locator('[id="contact"] form').first();
            await form.locator('input[name="contactName"]').waitFor({timeout: L.T});
            await form.locator('input[name="contactName"]').fill('');
            await form.locator('input[name="contactEmail"]').fill('');
            fact('nb3 Contact save, two emptied', await L.save(page, form, /\/contexts\/\d+/));
            fact('nb3 Contact', await L.readForm(form));
            await form.locator('input[name="contactName"]').fill('Ramiro Vaca');
            await L.sleep(300);
            fact('nb3 Contact, name typed', await L.readForm(form));
            await form.locator('input[name="contactEmail"]').fill('rvaca@mailinator.com');
            fact('nb3 Contact save, both typed', await L.save(page, form, /\/contexts\/\d+/));
            return;
        }

        // Organization: steps 3-7
        let dlg = await L.openAdd(page, wf);
        await field(dlg, 'givenName-en').fill(`Delta Research Group ${L.TAG}`);
        await author(dlg).check();
        fact('4 save', await L.save(page, dlg));
        fact('4 form', await L.readForm(dlg));
        await keep('4');
        await L.chooseType(dlg, 'Organization or group');
        await field(dlg, 'organizationName-en').fill(`Delta Research Group ${L.TAG}`);
        await field(dlg, 'country').selectOption({label: 'Canada'});
        await L.sleep(300);
        fact('6 form', await L.readForm(dlg));
        await keep('6');
        let first = await L.save(page, dlg);
        fact('6 Save pressed as it stands', first);
        if (first.disabled) {
            await L.touchEmail(dlg);
            fact('7 form, Email typed into and emptied', await L.readForm(dlg));
            fact('7 save', await L.save(page, dlg));
        }
        fact('7 list', await L.listRows(wf));

        // Anonymous: steps 8-10
        await L.sleep(700);
        dlg = await L.openAdd(page, wf);
        await field(dlg, 'givenName-en').fill(`Sam ${L.TAG}`);
        await author(dlg).check();
        fact('8 save', await L.save(page, dlg));
        await L.chooseType(dlg, 'Anonymous');
        fact('9 form', await L.readForm(dlg));
        await keep('9');
        first = await L.save(page, dlg);
        fact('9 Save pressed as it stands', first);
        if (first.disabled) {
            await L.touchEmail(dlg);
            fact('10 form, Email done', await L.readForm(dlg));
            await L.touchCountry(dlg);
            fact('10 form, Country done', await L.readForm(dlg));
            fact('10 save', await L.save(page, dlg));
        }
        fact('10 list', await L.listRows(wf));

        // Control: the type chosen before the first save
        await L.sleep(700);
        dlg = await L.openAdd(page, wf);
        await L.chooseType(dlg, 'Anonymous');
        await author(dlg).check();
        fact('control save', await L.save(page, dlg));
        fact('control list', await L.listRows(wf));
        await keep('end');
    } catch (e) {
        fact('error', L.flat(e.message, 500));
        await shot(page, `a34-${mode}-error`).catch(() => {});
    } finally {
        fact('5xx answers and page errors', failures);
        record(`a34-facts-${mode}`, facts);
        await close();
    }
});
