// PR review check — pkp/pkp-lib#14033 + ojs#6257 (pkp/pkp-lib#12711, main): the Navigation Menu item
// window's "Navigation Menu Item Type" select. The PR makes the type's hint the description of the
// field and moves `NavigationMenuItemsFormHandler.setType` to write the chosen type's description
// there; the fleets run the app's committed js/pkp.min.js (`enable_minified = On`), which the PR does
// not rebuild. Reads, per app, the label and the description of the select, and what Chromium
// exposes as its name and description, when the window opens and after two types are picked.
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js all \
//     shared/playwright/checks/sync/pkp-lib-14033/nav-item-type.js
//   SOURCE=1   loads the PR's own js/controllers/grid/navigationMenus/form/NavigationMenuItemsFormHandler.js
//              over the minified one before the window opens: what a rebuilt pkp.min.js (or
//              `enable_minified = Off`) gives
//
// Before (the PR's base): the label reads "Navigation Menu Item Type" above, the hint below the
// select is replaced by the picked type's description.
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const fs = require('fs');
const path = require('path');
const SOURCE = process.env.SOURCE === '1';
const fold = (s) => (s || '').replace(/\s+/g, ' ').trim();

forEachApp(async (app) => {
    const {NavigationTab} = require('../../../pages/NavigationChromePages');
    const scratch = tag('nit');
    const ctx = await app.api.createContext({tag: scratch, users: [{username: `${scratch}mgr`, roles: ['manager']}]});
    const {page, close} = await launch(app);
    const out = {minifiedScript: null, states: []};
    try {
        await signIn(page, `${scratch}mgr`);
        const tab = new NavigationTab(page, ctx.path);
        await page.goto(app.url(tab.url()));
        await idle(page);
        out.minifiedScript = await page.evaluate(() =>
            [...document.scripts].map((s) => s.src).filter((s) => /pkp(\.min)?\.js|NavigationMenuItemsFormHandler/.test(s)));
        if (SOURCE) {
            const src = fs.readFileSync(path.join(app.root, 'lib/pkp/js/controllers/grid/navigationMenus/form/NavigationMenuItemsFormHandler.js'), 'utf8');
            await page.evaluate(src);
            out.source = true;
        }
        const win = await tab.addItem();
        const read = async (when) => {
            const section = win.form.locator('#menuItemTypeSection');
            const state = await section.evaluate((el) => ({
                labels: [...el.querySelectorAll('label')].map((l) => l.innerText),
                description: [...el.querySelectorAll('.description')].map((d) => d.innerText),
                html: el.innerHTML.replace(/\s+/g, ' ').slice(0, 1500),
            }));
            const snap = await win.typeSelect.ariaSnapshot();
            const ax = await page.accessibility?.snapshot?.().catch(() => null);
            const name = await win.typeSelect.evaluate((el) => (el.labels ? [...el.labels].map((l) => l.innerText) : []));
            const describedBy = await win.typeSelect.getAttribute('aria-describedby');
            const descText = describedBy
                ? await page.locator(`[id="${describedBy}"]`).evaluateAll((els) => els.map((e) => e.innerText))
                : [];
            state.when = when;
            state.value = await win.typeSelect.inputValue();
            state.selectLabels = name.map(fold);
            state.describedBy = describedBy;
            state.describedByText = descText.map(fold);
            state.labels = state.labels.map(fold);
            state.description = state.description.map(fold);
            state.aria = snap;
            void ax;
            out.states.push(state);
            await shot(page, `nav-item-${SOURCE ? 'source-' : ''}${when}`, {viewport: true});
        };
        await read('opened');
        const values = await win.typeSelect.locator('option').evaluateAll((os) => os.map((o) => ({v: o.value, t: o.innerText})));
        out.options = values;
        const pick = values.filter((o) => o.v && o.v !== '0').slice(0, 2);
        for (const o of pick) {
            await win.typeSelect.selectOption(o.v);
            await page.waitForTimeout(600);
            await read(o.v);
        }
    } finally {
        record(SOURCE ? 'nav-item-type-source' : 'nav-item-type', out);
        await close();
    }
});
