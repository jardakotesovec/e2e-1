/**
 * @file playwright/support/legacy.js
 *
 * Helpers for the legacy jQuery-driven surfaces (grids, AjaxModals, the
 * file-upload wizard). Promoted from the OJS app-local helper when the OPS
 * suite became its second consumer (patterns.md: "promote it when a second
 * app suite needs it"); the app-local files re-export from here.
 */
const {expect} = require('@playwright/test');

/**
 * Wait until jQuery has no in-flight AJAX requests. The Playwright counterpart
 * of Cypress's cy.waitJQuery(); call it after interacting with legacy
 * jQuery-driven UI (AjaxModal saves, grid refreshes). No-op on pages without
 * jQuery.
 *
 * @param {import('@playwright/test').Page} page
 */
async function waitForJQueryIdle(page) {
    await page.waitForFunction(() => !window.jQuery || window.jQuery.active === 0);
}

/**
 * Wait until a legacy form has stopped moving, before a press on one of its
 * buttons: every part it loads by AJAX has arrived (a `load_url_in_div`
 * part, such as the reviewer forms' "Files To Be Reviewed" grid above "Add
 * Reviewer", renders its `.pkp_loading` placeholder until its answer lands
 * and then pushes the buttons down), no jQuery AJAX is in flight, no jQuery
 * animation runs (the "No Files Selected" warning then slides in over
 * 250 ms: the harness turns CSS motion off, not jQuery's timers) and every
 * web font is in (a late face reflows the text). Playwright checks a
 * click's target on the button-down only, so a shift between the down and
 * the up sends the up elsewhere and the press is lost without a sound: no
 * request, no error, the button merely focused (U31 S2/S4,
 * `.reports/flake-0930/u31s2s4/diagnosis.md`).
 *
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} [scope] the window or form
 *   whose AJAX parts must have arrived (its placeholders are server-rendered,
 *   so this also holds before the form's own handler has bound)
 */
async function waitForLegacyFormSettled(page, scope) {
    if (scope) {
        await expect(scope.locator('.pkp_loading'), 'the form\'s AJAX-loaded parts arrive').toHaveCount(0, {
            timeout: 30_000,
        });
    }
    await page.waitForFunction(
        () => {
            const $ = window.jQuery;
            return (!$ || ($.active === 0 && $(':animated').length === 0)) && document.fonts.status === 'loaded';
        },
        undefined,
        {timeout: 30_000}
    );
}

/**
 * Wait until a legacy jQuery UI tab (a remote panel's tab: the file-upload
 * wizard's "2. Review Details" and "3. Confirm") is current AND its panel
 * holds its answer. The tab reads `aria-selected="true"` as soon as its
 * fetch starts; until the answer is in the panel is empty (or holds the
 * step's earlier load), `aria-busy`, the tab `ui-tabs-loading`
 * (patterns.md "UI realities": a legacy jQuery UI tab is selected before
 * its panel is on screen). The wizard's footer button ("Continue", on the
 * last step "Complete") sits under the panels, so the answer landing
 * pushes it down (by about 100 px on step 3): a press made just before
 * has its button-down on the button and its button-up below it, and no
 * click reaches the button, without a sound. The wizard then stays on the
 * step with the button offered, and a test waiting for it to close or
 * move on times out (OMP U32 S6, OPS U21 S2,
 * `.reports/flake-1209/upload-wizard/diagnosis.md`). Settled: the tab and
 * panel marks cleared, the panel not empty, and any form in it live (its
 * validator attached, which marks it `novalidate`).
 *
 * @param {import('@playwright/test').Locator} scope the wizard's window
 * @param {string | RegExp} name the tab's name ("3. Confirm"); a string
 *   matches exactly
 */
async function legacyTabLoaded(scope, name, {timeout = 30_000} = {}) {
    const tab = scope.getByRole('tab', typeof name === 'string' ? {name, exact: true} : {name});
    await expect(tab).toHaveAttribute('aria-selected', 'true', {timeout});
    await expect(tab).not.toHaveClass(/\bui-tabs-loading\b/, {timeout});
    const panel = scope.locator(`[id="${await tab.getAttribute('aria-controls')}"]`);
    await expect(panel).not.toHaveAttribute('aria-busy', 'true', {timeout});
    await expect(panel, `the "${name}" panel holds its answer`).not.toBeEmpty({timeout});
    await expect(panel.locator('form.pkp_form:not([novalidate])')).toHaveCount(0, {timeout});
}

module.exports = {waitForJQueryIdle, waitForLegacyFormSettled, legacyTabLoaded};
