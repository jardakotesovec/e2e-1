// @ts-check
/**
 * @file playwright/pages/AuthorResponsePages.js
 *
 * OJS-local Page Objects for the "Author response to reviews" feature
 * (spec: docs/specs/U30-author-response-to-reviews.md). Navigation and the
 * workflow frame come from the shared WorkflowPage
 * (shared/playwright/pages/WorkflowPage.js); the Reviewers-panel flows come
 * from ReviewStagePages.js. This file owns the surfaces this feature adds
 * to the already-open review stage:
 *
 * - AuthorResponseTable — the editorial view's "Author Response" table: the
 *   "Request Response" header button, the per-author rows (Author cell,
 *   Response Status cell, the submitter's "View Response" button, the "…"
 *   More Actions menu with "View"/"Delete", and "Revert Decision" once the
 *   response is complete), the "Delete" and "Revert this decision?" dialogs.
 * - AuthorResponseCard — the author view's "Author Response" card: its
 *   status line and the "Submit Response" / "View Submitted Response"
 *   button.
 * - AuthorResponseWindow — the side windows: the author's "Submit Your
 *   Response to Reviewer Feedback" (the form with the rich-text "Author
 *   Response" body, the "Authors" checkboxes, "Submit Response" and
 *   "Cancel"; once submitted the same title opens read-only, closed by its
 *   "Close"), the editor's read-only "Author Response to Reviews" ("Cancel",
 *   "Modify Response", "Mark as Complete" with their confirmations), and the
 *   editor's "Modify Author Response" form ("Save Changes", "Cancel")
 *   (pkp-lib#13523, #13524, #13525); the view's date box ("Submitted
 *   on:" / "Completed on:"), the submitter's name above the note, and the
 *   "Save changes to this author response?" question of a public,
 *   completed response.
 * - editorsResponseLine — the editors' "An author response was submitted
 *   by {name}." line of the round status box and the dashboard row.
 * - RequestAuthorResponsePage — the full "Request Author Response" email
 *   page reached from "Request Response" or by its typed address: the "To"
 *   recipients, "Subject", the TinyMCE "Message", "Cancel"/"Submit Request"
 *   and the "Request for review response sent" dialog with its one link
 *   ("View Submission Summary", or "View Submission" on a typed address
 *   without `ret`) and Escape.
 *
 * The OMP and OPS absence suites and later features (U34 editorial
 * decisions, U26 maintenance) reuse these. Labels are the live locale
 * strings; DOM shapes confirmed against the running fleet (probe
 * .reports/U30/{pA,pB,pC,pD}, 2026-09-06).
 */
const {expect} = require('@playwright/test');
const {BasePage} = require('../../../../shared/playwright/pages/BasePage.js');
const {closeMenu} = require('../../../../shared/playwright/support/menus.js');
const {waitForEditorReady, editorIdOf} = require('../../../../shared/playwright/support/richtext.js');

/** One of the given `Y-m-d` days, for a regex (a read bracketed around midnight). */
const anyDay = (days) => `(${[].concat(days).join('|')})`;

/** Status-cell wordings (Rule 2). Read case-insensitively — the "Ready…" cell
 * is title-cased by CSS (innerText "Ready To Invite Author", DOM "Ready to
 * invite author"), so every match is a case-insensitive regex. */
const STATUS = {
    awaiting: /Awaiting reviews or editor confirmation/i,
    ready: /Ready to invite author/i,
    /** The table's status once a request is sent (pkp-lib#13525). */
    requested: /Response Requested/i,
    /** The line under "Response Requested": the request's date. */
    requestSentOn: (days) =>
        new RegExp(`Request sent on ${anyDay(days)}\\. Waiting for the author to respond\\.`, 'i'),
    /** The table's status once a response is in and not complete. */
    submittedOn: (days) => new RegExp(`Response submitted on ${anyDay(days)}`, 'i'),
    /** The table's status once an editor marked the response complete. */
    completedBy: (name) => new RegExp(`Response completed by ${name}`, 'i'),
    /** The author's card once a response is in (the card keeps this wording). */
    submittedBy: (name) => new RegExp(`A response was submitted by ${name}`, 'i'),
};

exports.STATUS = STATUS;

/**
 * The editors' line of the round status box and of the editorial
 * dashboard's "Editorial Activity" cell while a response is not complete
 * (Rule 16; Side effects "The editorial dashboard's line").
 */
exports.editorsResponseLine = (name) => `An author response was submitted by ${name}.`;

/**
 * The editorial "Author Response" table on the open review stage (Rules 1, 2,
 * 10, 11). Scopes to the table's accessible name, so it holds whichever
 * workflow round is showing.
 */
exports.AuthorResponseTable = class AuthorResponseTable extends BasePage {
    /**
     * @param {import('@playwright/test').Page} page
     */
    constructor(page) {
        super(page);
    }

    /** The table itself (aria-labelledby the "Author Response" h3). */
    table() {
        return this.page.getByRole('table', {name: 'Author Response'});
    }

    async expectVisible() {
        await expect(this.table()).toBeVisible({timeout: 30_000});
    }

    async expectAbsent() {
        await expect(this.table()).toHaveCount(0, {timeout: 30_000});
    }

    /** The "Request Response" header button (Rule 3). */
    requestResponseButton() {
        return this.page.getByRole('button', {name: 'Request Response', exact: true});
    }

    /**
     * A row by the author named in its FIRST cell. Once a response exists
     * every row's status cell names the submitter, so the row must be keyed
     * on the Author column, not on the row's whole text (pB screen note).
     */
    row(name) {
        return this.table()
            .locator('tbody tr')
            .filter({has: this.page.locator('td:first-child').filter({hasText: name})});
    }

    /** Every author row (order-independent reads take the count). */
    rows() {
        return this.table().locator('tbody tr');
    }

    /** A row's "Response Status" cell (the second column). */
    statusCell(name) {
        return this.row(name).locator('td').nth(1);
    }

    /**
     * A row's "View Response" button (the Actions column), shown only on the
     * row of the author who submitted the response; it opens the editor's
     * read-only "Author Response to Reviews" window.
     */
    viewResponseButton(name) {
        return this.row(name).getByRole('button', {name: 'View Response', exact: true});
    }

    /** A row's "More Actions" ("…") button, present only once a response exists. */
    moreActions(name) {
        return this.row(name).getByRole('button', {name: 'More Actions'});
    }

    /**
     * A menu item of an open "More Actions" menu ("View" / "Delete"). The
     * headlessui/DropdownActions menu portals to the document root, so the
     * item resolves page-wide, never inside the row.
     */
    menuItem(name) {
        return this.page.getByRole('menuitem', {name, exact: true});
    }

    /** Open a row's "…" menu and press one of its items. */
    async openRowMenu(name) {
        await this.moreActions(name).click();
    }

    /**
     * Close the open row menu without choosing. Escape on the menu itself:
     * a page-level Escape in the two frames before headlessui focuses the
     * menu closes the whole workflow panel (support/menus.js).
     */
    async closeRowMenu() {
        await closeMenu(this.page);
    }

    /**
     * The "Delete" confirm dialog (Rule 11), verified against its body: the
     * public wording on a completed response to publicly visible reviews.
     */
    deleteDialog({isPublic = false} = {}) {
        return isPublic
            ? this.page
                .getByRole('dialog', {name: 'Delete this public response?', exact: true})
                .filter({hasText: 'This will delete the response, and it will not appear on the article page.'})
            : this.page
                .getByRole('dialog', {name: 'Delete this response?', exact: true})
                .filter({hasText: 'This will delete the response and clear the request.'});
    }

    /**
     * Press "…" › "Delete", then answer the dialog. Resolves once the dialog
     * has closed. The table itself catches up on its own a few seconds later
     * (poll the status cell after this).
     */
    async deleteResponse(name, {confirm = true, isPublic = false} = {}) {
        await this.openRowMenu(name);
        await this.menuItem('Delete').click();
        const dialog = this.deleteDialog({isPublic});
        await expect(dialog).toBeVisible({timeout: 30_000});
        await dialog.getByRole('button', {name: confirm ? 'Delete response' : 'Cancel', exact: true}).click();
        await expect(dialog).toHaveCount(0, {timeout: 30_000});
    }

    /** The "Revert this decision?" confirm dialog (a complete response's "…" › "Revert Decision"). */
    revertDialog() {
        return this.page.getByRole('dialog', {name: 'Revert this decision?'});
    }

    /**
     * Press "…" › "Revert Decision" and confirm with "Revert Decision".
     * Resolves with the status of the request the confirmation sends; the
     * table refreshes itself after it (poll the status cell).
     */
    async revertDecision(name) {
        await this.openRowMenu(name);
        await this.menuItem('Revert Decision').click();
        const dialog = this.revertDialog();
        await expect(dialog).toBeVisible({timeout: 30_000});
        const answer = this.page.waitForResponse(
            (r) => /\/authorResponse\/\d+\/confirmation$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET',
            {timeout: 30_000}
        );
        await dialog.getByRole('button', {name: 'Revert Decision', exact: true}).click();
        const status = (await answer).status();
        await expect(dialog).toHaveCount(0, {timeout: 30_000});
        return status;
    }

    /**
     * Wait for a row's status cell to settle on the given wording. Used after
     * a delete (the table refreshes itself within ~15 s) or a stage switch
     * (the rows can read "No Items" for a moment first).
     */
    async expectStatus(name, pattern) {
        await expect(this.statusCell(name)).toContainText(pattern, {timeout: 30_000});
    }
};

/**
 * The author view's "Author Response" card (Rules 6, 8, 9). The card is the
 * h4 "Author Response" that ends the review stage; when the response window
 * is closed its button's name is unique to the card.
 */
exports.AuthorResponseCard = class AuthorResponseCard extends BasePage {
    /**
     * @param {import('@playwright/test').Page} page
     */
    constructor(page) {
        super(page);
    }

    /** The workflow side modal the card lives in. */
    modal() {
        return this.page.getByRole('dialog').first();
    }

    /** The card heading (h4). On the author view the table (h3) is absent. */
    heading() {
        return this.modal().getByRole('heading', {name: 'Author Response', exact: true});
    }

    async expectVisible() {
        await expect(this.heading()).toBeVisible({timeout: 30_000});
    }

    async expectAbsent() {
        await expect(this.heading()).toHaveCount(0, {timeout: 30_000});
    }

    /** The card's "Submit Response" button (before a response exists). */
    submitButton() {
        return this.modal().getByRole('button', {name: 'Submit Response', exact: true});
    }

    /** The card's "View Submitted Response" button (after one exists). */
    viewButton() {
        return this.modal().getByRole('button', {name: 'View Submitted Response', exact: true});
    }

    /**
     * The card's place on the author's stage (Rule 1): its heading follows
     * the heading `above` ("Revisions Uploaded") and precedes the heading
     * `below` ("Review Tasks & Discussions") in the workflow window, read
     * by document order once all three headings are on screen.
     */
    async expectPlacedBetween(above, below) {
        const modal = this.modal();
        await expect(modal.getByRole('heading', {name: above, exact: true})).toBeVisible({timeout: 30_000});
        await expect(modal.getByRole('heading', {name: below, exact: true})).toBeVisible({timeout: 30_000});
        await this.expectVisible();
        await expect
            .poll(
                () =>
                    modal.evaluate(
                        (root, [a, b]) => {
                            const headings = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')];
                            const find = (text) => headings.find((h) => h.textContent.trim() === text);
                            const top = find(a);
                            const card = find('Author Response');
                            const bottom = find(b);
                            if (!top || !card || !bottom) {
                                return 'missing';
                            }
                            const follows = (x, y) =>
                                Boolean(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
                            return follows(top, card) && follows(card, bottom) ? 'between' : 'out of place';
                        },
                        [above, below]
                    ),
                {timeout: 30_000}
            )
            .toBe('between');
    }

    /** The card's status text ("Respond to Reviews" / "A response was submitted by …"). */
    async expectStatus(pattern) {
        await expect(this.heading().locator('xpath=ancestor::div[1]')).toContainText(pattern, {
            timeout: 30_000,
        });
    }
};

/**
 * The response side windows (Rules 8–10, pkp-lib#13523–13525), each a
 * side-modal dialog named by its title:
 *
 * - the author's "Submit Your Response to Reviewer Feedback": before a
 *   response, the form (the rich-text "Author Response" body, one
 *   "Authors" checkbox per contributor, "Submit Response", "Cancel");
 *   after one, the same title opens read-only (the text and the ticked
 *   authors as plain text, no button but the header's "Close");
 * - the editor's "Author Response to Reviews" (`{editor: true}`):
 *   read-only, the submitter's name, the date box, the text, and
 *   "Cancel", "Modify Response", "Mark as Complete";
 * - the editor's "Modify Author Response" (`{modify: true}`), the form
 *   "Modify Response" opens after its confirmation, saved by "Save
 *   Changes".
 */
exports.AuthorResponseWindow = class AuthorResponseWindow extends BasePage {
    /**
     * @param {import('@playwright/test').Page} page
     * @param {{editor?: boolean, modify?: boolean}} [options] the editor's
     *   read-only view, or the editor's modify form (default the author's window)
     */
    constructor(page, {editor = false, modify = false} = {}) {
        super(page);
        if (modify) {
            this.title = 'Modify Author Response';
            this.submitLabel = 'Save Changes';
        } else {
            this.title = editor ? 'Author Response to Reviews' : 'Submit Your Response to Reviewer Feedback';
            this.submitLabel = 'Submit Response';
        }
    }

    /** The open window (the side-modal dialog named by this window's title). */
    modal() {
        return this.page.getByRole('dialog', {name: this.title, exact: true});
    }

    async expectOpen() {
        await expect(this.modal()).toBeVisible({timeout: 30_000});
    }

    async expectClosed() {
        await expect(this.modal()).toHaveCount(0, {timeout: 30_000});
    }

    /** The rich-text "Author Response" box's iframe (TinyMCE `<id>_ifr`, the window's first: the primary locale's). */
    bodyFrame() {
        return this.modal().locator('iframe').first();
    }

    /** Every rich-text box of the window (none in a read-only view). */
    editors() {
        return this.modal().locator('iframe');
    }

    /** The rich-text "Author Response" body (TinyMCE, first iframe of the window). */
    body() {
        return this.bodyFrame().contentFrame().locator('body');
    }

    /**
     * Wait until the body's TinyMCE editor is `initialized`. The window's
     * title and buttons render before the editor has its content
     * stylesheets; keys typed into the body before then are wiped by the
     * editor's init and never reach the form, so "Submit Response" / "Save
     * Changes" stays greyed for good (patterns.md "UI realities": every
     * TinyMCE box is ready before the first key;
     * .reports/flake-1203/u30-submit-response).
     */
    async bodyReady() {
        await expect(this.bodyFrame()).toBeAttached({timeout: 30_000});
        await waitForEditorReady(this.page, await editorIdOf(this.bodyFrame()));
    }

    /** Type text into the body at the caret (after the editor is ready). */
    async typeBody(text) {
        await this.bodyReady();
        const body = this.body();
        await body.click();
        await body.pressSequentially(text);
    }

    /**
     * Choose the form's language tab `language` ("French"; shown when the
     * journal has more than one form language) and type `text` at the
     * caret of that language's box, once its editor is ready. The tab sets
     * the language's box, headed with its name, beside the primary
     * language's "Author Response" box: the window's last editor.
     */
    async typeInLanguage(language, text) {
        await this.modal().getByRole('button', {name: language, exact: true}).click();
        const frame = this.editors().last();
        await expect(this.editors()).toHaveCount(2, {timeout: 30_000});
        await waitForEditorReady(this.page, await editorIdOf(frame));
        const body = frame.contentFrame().locator('body');
        await body.click();
        await body.pressSequentially(text);
    }

    /** Replace the body text cleanly (Meta/Ctrl+A then type — Rule 8, pB note). */
    async fillBody(text) {
        await this.bodyReady();
        const body = this.body();
        await body.click();
        await this.page.keyboard.press('ControlOrMeta+A');
        await this.page.keyboard.press('Delete');
        await body.pressSequentially(text);
    }

    /** An "Authors" checkbox by the contributor's display name. */
    authorCheckbox(name) {
        return this.modal().getByRole('checkbox', {name});
    }

    /** Every checkbox of the window (none in a read-only view). */
    checkboxes() {
        return this.modal().getByRole('checkbox');
    }

    /** The form's submit button ("Submit Response" for the author, "Save Changes" in the modify form). */
    submitButton() {
        return this.modal().getByRole('button', {name: this.submitLabel, exact: true});
    }

    cancelButton() {
        return this.modal().getByRole('button', {name: 'Cancel', exact: true});
    }

    /** The side modal's own header "Close" (the author's read-only view has no other way out). */
    closeButton() {
        return this.modal().getByRole('button', {name: 'Close', exact: true});
    }

    /** The window's intro/description paragraph text. */
    intro() {
        return this.modal().locator('p').first();
    }

    async cancel() {
        await this.cancelButton().click();
        await this.expectClosed();
    }

    async close() {
        await this.closeButton().click();
        await this.expectClosed();
    }

    /**
     * The question a changed form asks on its "Cancel": dialog "Warning",
     * "The data on this form has changed. Do you wish to continue without
     * saving?", "Yes" / "No". The editors' "Modify Author Response" (U30
     * finding T-ojs-1, 2026-12-10) and, since pkp/ui-library#1023, the
     * author's "Submit Your Response to Reviewer Feedback" (Rule 8a).
     */
    discardWarning() {
        return this.page
            .getByRole('dialog', {name: 'Warning'})
            .filter({hasText: 'The data on this form has changed.'});
    }

    /**
     * "Cancel" on a changed form, leaving its "Warning" open: returns the
     * dialog, for the caller to read and answer.
     */
    async cancelExpectingWarning() {
        await this.cancelButton().click();
        const warning = this.discardWarning();
        await expect(warning).toBeVisible({timeout: 30_000});
        return warning;
    }

    /** "Cancel" on a changed form, then "Yes" in "Warning": the form closes unsaved. */
    async cancelDiscarding() {
        await this.cancelButton().click();
        const warning = this.discardWarning();
        await expect(warning).toBeVisible({timeout: 30_000});
        await warning.getByRole('button', {name: 'Yes', exact: true}).click();
        await this.expectClosed();
    }

    // -- the editor's read-only view --------------------------------------

    modifyButton() {
        return this.modal().getByRole('button', {name: 'Modify Response', exact: true});
    }

    markCompleteButton() {
        return this.modal().getByRole('button', {name: 'Mark as Complete', exact: true});
    }

    /** The confirmation "Modify Response" raises. */
    modifyDialog() {
        return this.page.getByRole('dialog', {name: 'Modify this author response?'});
    }

    /** The confirmation "Mark as Complete" raises. */
    markCompleteDialog() {
        return this.page.getByRole('dialog', {name: 'Mark this author response as complete?'});
    }

    /**
     * The view's date box by its heading, "Submitted on:" or "Completed
     * on:" (a level-2 heading followed by the date and time, Rules 10, 15;
     * absent from a Funding Coordinator's view).
     */
    dateBoxHeading(label) {
        return this.modal().getByRole('heading', {name: label, exact: true});
    }

    /** Either date-box heading (for an absence read). */
    anyDateBox() {
        return this.modal().getByRole('heading', {name: /^(Submitted|Completed) on:$/});
    }

    /**
     * The date box reads `label` ("Submitted on:" / "Completed on:") over a
     * date of `days` and a time ("2026-12-10 12:04 PM", the short
     * date-and-time format, note v).
     */
    async expectDateBox(label, days) {
        await expect(this.dateBoxHeading(label)).toBeVisible({timeout: 30_000});
        const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        await expect(this.modal()).toContainText(
            new RegExp(`${escaped}\\s*${anyDay(days)} \\d{1,2}:\\d{2}\\s?(AM|PM)`, 'i'),
            {timeout: 30_000}
        );
    }

    /**
     * Every element of the window whose whole text is `name`: in an
     * editor's view the submitter's name above the note's sentence and the
     * name under "Authors"; in a Funding Coordinator's view only the latter.
     */
    nameMentions(name) {
        return this.modal().getByText(name, {exact: true});
    }

    /**
     * The names a read-only view lists under its "Authors" heading (the
     * author's view after the submit, the editor's "Author Response to
     * Reviews"), one entry per name in screen order: the level-2 heading
     * "Authors" and the column right after it, one block per contributor
     * (probe .reports/U30/tojs/s10-*-view, 2026-12-14). Read the whole
     * list with `toHaveText([...])` to assert a name "alone".
     */
    listedAuthors() {
        return this.modal()
            .getByRole('heading', {name: 'Authors', exact: true})
            .locator('xpath=following-sibling::div[1]/div');
    }

    /**
     * The question "Save Changes" raises in the modify form on a public,
     * completed response (Rules 10b, 15): "Save changes to this author
     * response?" with "Save Changes" and "Cancel".
     */
    saveQuestion() {
        return this.page.getByRole('dialog', {name: 'Save changes to this author response?'});
    }

    /**
     * "Modify Response", then the confirmation's "Modify Author Response":
     * resolves with the open "Modify Author Response" form, its body editor
     * ready. The confirmation's text is read by the caller through
     * `modifyDialog()` before this when it matters (`confirm: false`
     * stops at the open confirmation).
     */
    async openModify({confirm = true} = {}) {
        await this.modifyButton().click();
        const dialog = this.modifyDialog();
        await expect(dialog).toBeVisible({timeout: 30_000});
        if (!confirm) {
            return null;
        }
        await dialog.getByRole('button', {name: 'Modify Author Response', exact: true}).click();
        await expect(dialog).toHaveCount(0, {timeout: 30_000});
        const form = new AuthorResponseWindow(this.page, {modify: true});
        await form.expectOpen();
        await form.bodyReady();
        return form;
    }

    /**
     * In the modify form: press "Save Changes" and resolve with the status
     * of the save it sends, once the form has closed.
     */
    async saveChanges() {
        const answer = this.page.waitForResponse(
            (r) => /\/authorResponse\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET',
            {timeout: 30_000}
        );
        await this.submitButton().click();
        const status = (await answer).status();
        await this.expectClosed();
        return status;
    }

    /**
     * "Mark as Complete", then the confirmation's "Mark as Complete":
     * resolves with the status of the request the confirmation sends.
     */
    async markAsComplete() {
        await this.markCompleteButton().click();
        const dialog = this.markCompleteDialog();
        await expect(dialog).toBeVisible({timeout: 30_000});
        const answer = this.page.waitForResponse(
            (r) => /\/authorResponse\/\d+\/confirmation$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET',
            {timeout: 30_000}
        );
        await dialog.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
        const status = (await answer).status();
        await expect(dialog).toHaveCount(0, {timeout: 30_000});
        return status;
    }
};

/** A page notice (toast) by its text (patterns.md pitfall 14c). */
exports.pageNotice = (page, text) => page.locator('.app__notifications .pkpNotification').filter({hasText: text});

/**
 * The full "Request Author Response" email page (Rules 4, 4a, 14). Reached
 * from the table's "Request Response" (with a `ret`) or by its typed address
 * (no `ret`). One TinyMCE "Message" editor loads after the page's own
 * request, so callers wait for `expectLoaded()` before submitting (an early
 * submit posts an empty body and 422s with no dialog — pB note).
 */
exports.RequestAuthorResponsePage = class RequestAuthorResponsePage extends BasePage {
    /**
     * @param {import('@playwright/test').Page} page
     * @param {string} contextPath
     */
    constructor(page, contextPath) {
        super(page);
        this.contextPath = contextPath;
    }

    /** The typed address for a round (Rule 14; the review stage is 3). */
    url(submissionId, reviewRoundId) {
        return this.contextUrl(
            this.contextPath,
            `/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId=${reviewRoundId}&submissionId=${submissionId}`
        );
    }

    async goto(submissionId, reviewRoundId) {
        await this.page.goto(this.url(submissionId, reviewRoundId));
    }

    heading() {
        return this.page.getByRole('heading', {name: 'Request Author Response', level: 1});
    }

    subject() {
        return this.page.getByRole('textbox', {name: 'Subject'});
    }

    /** The TinyMCE "Message" body (the composer's iframe). */
    messageBody() {
        return this.page.locator('iframe[id^="composer-body"]').first().contentFrame().locator('body');
    }

    /**
     * A field's own error under it (Rule 4a): `subject` or `body` (the
     * "Message" editor). The Composer renders `#composer-<field>-error`.
     */
    fieldError(field) {
        return this.page.locator(`#composer-${field}-error`);
    }

    /** The generic "Error" dialog (Rule 4a's other refusals). */
    errorDialog() {
        return this.page.getByRole('dialog', {name: 'Error', exact: true});
    }

    /** Empty the "Message" editor (select all, delete). */
    async clearMessage() {
        await this.messageBody().click();
        await this.page.keyboard.press('ControlOrMeta+A');
        await this.page.keyboard.press('Delete');
        await expect(this.messageBody()).toHaveText('', {timeout: 10_000});
    }

    /**
     * Press "Submit Request" and return the status of the request it sends,
     * for a press the page is expected to refuse (Rule 4a).
     */
    async pressSubmitExpectingAnswer() {
        const answer = this.page.waitForResponse(
            (r) => r.url().includes('/authorResponse/requestResponse') && r.request().method() === 'POST',
            {timeout: 30_000}
        );
        await this.submitRequestButton().click();
        return (await answer).status();
    }

    addCcBccButton() {
        return this.page.getByRole('button', {name: 'Add CC/BCC'});
    }

    ccInput() {
        return this.page.getByRole('textbox', {name: 'CC', exact: true});
    }

    bccInput() {
        return this.page.getByRole('textbox', {name: 'BCC', exact: true});
    }

    /** The recipients ("To") region. Its input is disabled — there is no box
     * to add anyone (Rule 13). */
    recipientsDisabled() {
        return this.page.locator('.pkpAutosuggest--disabled');
    }

    /** The "To" chips, one badge per assigned author (Rule 13). */
    recipientChips() {
        return this.recipientsDisabled().locator('.pkpAutosuggest__selection');
    }

    /** One "To" chip by the author's display name. */
    recipientChip(name) {
        return this.recipientChips().filter({hasText: name});
    }

    /**
     * The box that would add a recipient. The autosuggest renders its input
     * only while enabled, so on the request page this resolves to nothing
     * (Rule 13: "no box to add anyone"); assert it with `toHaveCount(0)`.
     */
    recipientAddBox() {
        return this.recipientsDisabled().locator('.pkpAutosuggest__input');
    }

    cancelButton() {
        return this.page.getByRole('button', {name: 'Cancel', exact: true});
    }

    submitRequestButton() {
        return this.page.getByRole('button', {name: 'Submit Request', exact: true});
    }

    /**
     * The page and its template have loaded: the heading is up, the message
     * iframe has attached, its "Loading" placeholder is gone and the body
     * holds the template. Submitting before this posts an empty body (422).
     */
    async expectLoaded() {
        await expect(this.heading()).toBeVisible({timeout: 30_000});
        await expect(this.subject()).not.toHaveValue('', {timeout: 30_000});
        await expect(this.messageBody()).not.toHaveText('', {timeout: 30_000});
        await expect(this.page.getByText('Loading', {exact: true})).toHaveCount(0, {timeout: 30_000});
    }

    /** The "Request for review response sent" dialog (Rule 4). */
    sentDialog() {
        return this.page.getByRole('dialog', {name: 'Request for review response sent'});
    }

    /** The sent dialog's link when the page had a `ret` (Rule 4). */
    viewSubmissionSummaryLink() {
        return this.sentDialog().getByRole('link', {name: 'View Submission Summary'});
    }

    /** The sent dialog's link when the page was typed without `ret` (Rule 14). */
    viewSubmissionLink() {
        return this.sentDialog().getByRole('link', {name: 'View Submission', exact: true});
    }

    /** Every link the sent dialog offers (Rule 4: one). */
    sentDialogLinks() {
        return this.sentDialog().getByRole('link');
    }

    /** Escape on the open sent dialog (Rule 4: it has no close button). */
    async closeSentDialogWithEscape() {
        await expect(this.sentDialog()).toBeVisible();
        await this.page.keyboard.press('Escape'); // lint-ok: escape the spec's Escape on the sent dialog (Rules 4, 14)
    }

    /**
     * The page has handed over to the editorial workflow screen (after
     * "Cancel", the sent dialog's link or Escape): the address has left
     * `reviewResponse/` for `dashboard/editorial`. The caller reads the
     * workflow panel itself through WorkflowPage.
     */
    async waitForWorkflow() {
        await this.page.waitForURL((url) => url.pathname.includes('/dashboard/editorial'), {
            waitUntil: 'commit',
            timeout: 30_000,
        });
    }

    /**
     * Submit the request and wait for the sent dialog. Callers must have
     * awaited `expectLoaded()` first.
     */
    async submit() {
        await this.submitRequestButton().click();
        await expect(this.sentDialog()).toBeVisible({timeout: 30_000});
    }
};
