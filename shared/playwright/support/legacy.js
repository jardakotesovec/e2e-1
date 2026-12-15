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
 * Wait until the page has applied the answer to a legacy AJAX form's
 * submit, after `waitForResponse` has seen it. Playwright's `response`
 * fires on the answer's headers; `AjaxFormHandler` applies the answer in
 * jQuery's callback once the body is read: a refusal answered 200 with the
 * form again (`JSONMessage(true, $form->fetch())`) swaps the pressed
 * `<form>` for a new one holding the posted values (`Handler.replaceWith`),
 * whose handler binds a tick later still (its inline `$(function () {…})`
 * runs from jQuery's ready promise). Between the answer and that swap the
 * old form is still on screen, so a box filled there is thrown away with it
 * and the next press posts the refused value again (OMP U73 S2 on CI,
 * `.reports/flake-2026-10-16/u73s2-pubdate/diagnosis.md`). Settled: no
 * jQuery request in flight (the callback runs before jQuery counts the
 * request done) and every shown form with `formId` has its handler bound.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} formId the form's id (`addPubDateForm`)
 */
async function legacyAnswerApplied(page, formId) {
    await page.waitForFunction(
        (id) => {
            const $ = window.jQuery;
            if (!$ || $.active !== 0) return false;
            return [...document.querySelectorAll(`form[id="${id}"]`)]
                .filter((form) => form.checkVisibility())
                .every((form) => $(form).data('pkp.handler') !== undefined);
        },
        formId,
        {timeout: 30_000}
    );
}

/**
 * Wait out a just-closed legacy window's cleanup. A window a jQuery link
 * action opened (`ModalRequest`: a confirmation such as the reviewer
 * wizard's "Review Guidelines" or "About Due Dates", an AjaxModal) is hidden
 * at once by `ModalHandler.modalClose`, which tears it down on a 300 ms page
 * timer; that teardown's `ModalRequest.finish` calls a plain `focus()` on the
 * opener, so the page scrolls back to the opener and keys typed meanwhile
 * go to it. A press made inside those 300 ms can lose its click without a
 * sound: Playwright checks a click's target on the button-down only, the
 * scroll between the down and the up sends the up elsewhere, and no click
 * reaches the button (OMP U28 S15's "Submit Review" after the guidelines
 * dialog, `.reports/flake-1116/u28s15-submit-dialog/diagnosis.md`). A page
 * timer started after the close falls due after the app's and runs after
 * it, however loaded the page is. Windows opened from a Vue menu
 * (`openSideModal`) have no such teardown; the modal store's own 450 ms
 * close slot is patterns.md pitfall 4f.
 *
 * @param {import('@playwright/test').Page} page
 */
async function pastLegacyModalCleanup(page) {
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 350)));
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

/**
 * Wait until no legacy AJAX load is in flight or about to start: `jQuery.active`
 * is 0, and still 0 once jQuery's ready callbacks queued so far have run. An
 * answer a legacy window applies starts the parts it loads in
 * `$(function () {…})` (`load_url_in_div`, `UrlInDivHandler`), which jQuery 3
 * runs a task later, so `jQuery.active` reads 0 between the answer and the
 * part's request (`waitForJQueryIdle` can pass there); a ready callback this
 * helper queues runs after those. A part's answer is handled, a refusal's
 * `alert()`s included, before jQuery counts its request done.
 *
 * Why it matters for a press: Chromium drops a button-down or button-up that
 * reaches it while an `alert()` is open, and Playwright's auto-dismiss is
 * late on a loaded runner. The assistant roles' "History" in a file's "More
 * Information" is refused with two alerts (U36 A3, A27) a moment after the
 * window opens, so a tab pressed then kept its hover, maybe its focus, and
 * was never selected (OMP U36 S6 on CI,
 * `.reports/flake-1215/u36s6/diagnosis.md`). This waits until the loads have
 * answered, whatever the answer; it reads nothing about it.
 *
 * @param {import('@playwright/test').Page} page
 */
async function legacyLoadsSettled(page, {timeout = 30_000} = {}) {
    await expect
        .poll(
            () =>
                page.evaluate(
                    () =>
                        new Promise((resolve) => {
                            const $ = window.jQuery;
                            if (!$) return resolve(true);
                            if ($.active !== 0) return resolve(false);
                            $(() => resolve($.active === 0));
                        })
                ),
            {message: 'no legacy AJAX load in flight or queued to start', timeout, intervals: [50]}
        )
        .toBe(true);
}

module.exports = {
    waitForJQueryIdle,
    waitForLegacyFormSettled,
    legacyAnswerApplied,
    pastLegacyModalCleanup,
    legacyTabLoaded,
    legacyLoadsSettled,
};
