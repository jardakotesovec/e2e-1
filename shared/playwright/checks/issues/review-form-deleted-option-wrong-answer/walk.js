// pkp/pkp-lib#13606 issue walk: after a response option is deleted from a "Radio buttons" or
// "Checkboxes" question of a review form, the editor's Review Details and the review's XML and PDF
// downloads show other options than the reviewer chose. Issue report:
// docs/issues/pkp-lib-13606-review-form-deleted-option-wrong-answer.md.
// On PKP's default test dataset (a dataset fleet, harness.md "Dataset fleets"), journal or press
// `publicknowledge`. The kit builds nothing: the review form is made on screen, as the Steps say.
// A preprint server has no review: not walked. Helpers: ./lib.js.
//
// MODE=steps (default), OJS submission 7 / OMP submission 16:
//   1-2  `dbarnes`: Settings › Workflow › "Review" › "Review Forms": "lv9d review form" with "lv9d
//        radio" (Radio buttons: lv9d Alpha, Beta, Gamma, Delta) and "lv9d checkboxes" (Checkboxes: lv9d
//        Red, Yellow, Green, Blue)
//   3    each item's "Edit": the option "lv9d Beta" / "lv9d Yellow" deleted, "Save"
//   4    the form's "Active" box, "OK"
//   5    the workflow: Aisla McCrae's [Al Zacharia's] and Adela Gallego's [Gonzalo Favio's] rows "Edit" › the form
//   6    McCrae [Zacharia]: accept, step 3, "lv9d Delta", "lv9d Green" and "lv9d Blue", (OJS) "Accept
//        Submission", submit
//   7    Gallego [Favio]: the same with "lv9d Gamma" and "lv9d Blue" only
//   8    `dbarnes`: "Read Review" on Paul Hudson's [Adela Gallego's] free-form review, "Download Review
//        Form" › "Editor Form Shows All Review Sections (PDF)" (the XML entries need the install's
//        temporary files folder, which the first review PDF makes: U27 A49)
//   9    "Read Review" on McCrae's [Zacharia's] review: what Review Details shows under each question
//   10   "Download Review Form" › "Editor Form Shows All Review Sections (XML)"
//   11   the same menu's "Editor Form Shows All Review Sections (PDF)" (a step on 3.5 only; on main
//        the entry is pressed too and its answer recorded: it fails there for another reason, U27 A55)
//   12   (main) "Modify Review" › "Modify Review": what the window marks
//   13   "Save Changes", nothing changed: the request, its answer and the notices
//   14   "Read Review" on Gallego's [Favio's] review: Review Details, "Modify Review", "lv9d Gamma"
//        picked under "lv9d radio", "Save Changes"
//   15   "Activity Log": the lines, each form line's "View changes"
//   16   Gallego [Favio]: the completed review's step 3
//   17   `dbarnes`: "Decline Submission": the letter (read, then "Cancel" › "Cancel Decision")
// MODE=nb, the neighbour alone (fix in and out): steps 1-6 and 8-13 with no option deleted from the two
//   questions, and a third, "lv9d drop-down" (Drop-down box: lv9d One … Four) with "lv9d Two" deleted;
//   the reviewer also chooses "lv9d Four"; on main "Modify Review" › "Save Changes" must save.
// Every step records the state it finds and never throws on the state a fix brings. After the
// downloads the stored options and responses are read from the database (evidence, not a step).
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   bin/app-lock.sh shared ojs,omp -- env PROBE_FEATURE=<feature> PROBE_AGENT=<id> \
//                 node bin/probe.js all shared/playwright/checks/issues/review-form-deleted-option-wrong-answer/walk.js
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 in front, with the 3.5 fleet's feature.
// Fix trial:    PROBE_RUN=fix (steps), PROBE_RUN=nb-in / nb-out with MODE=nb.
// Facts: .reports/<feature>/<id>/lv9d-facts-<mode>[-<run>]-<app>.json; downloads lv9d-dl-<label>[-<run>]-<app>.<ext>
// (a PDF's first page is kept beside it as <file>.png: which options the PDF marks is drawn, not text)
const {forEachApp, launch, signIn, screen, shot, record, idle, serverLog, sql} = require('../../../probe');
const L = require('./lib.js');

const MODE = process.env.MODE || 'steps';
const NB = MODE === 'nb';
const FORM = 'lv9d review form';
const RADIO = {question: 'lv9d radio', type: 'Radio buttons (you can only choose one)', options: ['lv9d Alpha', 'lv9d Beta', 'lv9d Gamma', 'lv9d Delta']};
const BOXES = {question: 'lv9d checkboxes', type: 'Checkboxes (you can choose one or more)', options: ['lv9d Red', 'lv9d Yellow', 'lv9d Green', 'lv9d Blue']};
const DROP = {question: 'lv9d drop-down', type: 'Drop-down box', options: ['lv9d One', 'lv9d Two', 'lv9d Three', 'lv9d Four']};
const ITEMS = NB ? [RADIO, BOXES, DROP] : [RADIO, BOXES];
const DELETIONS = NB ? [{question: DROP.question, option: 'lv9d Two'}]
    : [{question: RADIO.question, option: 'lv9d Beta'}, {question: BOXES.question, option: 'lv9d Yellow'}];
const ANSWERS = [
    {question: RADIO.question, kind: 'radio', choose: 'lv9d Delta'},
    {question: BOXES.question, kind: 'checkboxes', choose: ['lv9d Green', 'lv9d Blue']},
    ...(NB ? [{question: DROP.question, kind: 'drop', choose: 'lv9d Four'}] : []),
];
const ANSWERS2 = [
    {question: RADIO.question, kind: 'radio', choose: 'lv9d Gamma'},
    {question: BOXES.question, kind: 'checkboxes', choose: ['lv9d Blue']},
];
const QUESTIONS = ITEMS.map((i) => i.question);

/** The `custom-meta` values of an exported review, by question. */
function xmlAnswers(xml) {
    const out = {};
    for (const q of QUESTIONS) {
        const m = new RegExp(`<meta-name>${q}</meta-name>\\s*<meta-value>([^<]*)</meta-value>|<meta-name>${q}</meta-name>\\s*<meta-value\\s*/>`).exec(String(xml || ''));
        out[q] = m ? (m[1] || '') : null;
    }
    return out;
}

forEachApp(async (app) => {
    const c = L.CASES[app.name];
    if (!c) { console.log(`[lv9d ${app.name}] no review: not walked`); return; }
    const o = {app: app.name, line: app.line || 'main', mode: MODE, submission: c.id};
    const {page, close} = await launch(app);
    const log = serverLog(app);
    const snap = async (label) => {
        const s = await screen(page).catch((e) => ({error: L.flat(e.message)}));
        record(label, s); await shot(page, label).catch(() => {});
        return s;
    };
    const step = async (key, fn) => {
        try { o[key] = await fn(); } catch (e) {
            o[key] = {threw: L.flat(e.message, 400)};
            await snap(`lv9d-${MODE}-${key}-threw`);
        }
        console.log(`[lv9d ${app.name} ${MODE}] ${key}`, JSON.stringify(o[key]).slice(0, 3000));
        return o[key];
    };
    const pdfs = L.pdfTextReader(app);
    try {
        await signIn(page, 'dbarnes');
        await step('form', async () => L.createReviewForm(page, app, {title: FORM, items: ITEMS}));                                // 1-2
        for (const d of DELETIONS) {                                                                                               // 3
            await step(`deleted-${d.question.replace(/\W+/g, '-')}`, async () => {
                const r = await L.deleteOption(page, app, {...d, onOpen: () => snap(`lv9d-${MODE}-item-open-${d.question.replace(/\W+/g, '-')}`)});
                await snap(`lv9d-${MODE}-deleted-${d.question.replace(/\W+/g, '-')}`);
                return r;
            });
        }
        await step('active', async () => L.activateReviewForm(page, app, FORM));                                                   // 4
        await step('given', async () => L.giveReviewForm(page, app, c.id, c.reviewer.name, FORM));                                 // 5
        if (!NB) await step('given2', async () => L.giveReviewForm(page, app, c.id, c.second.name, FORM));
        await step('review', async () => {                                                                                         // 6
            await signIn(page, c.reviewer.username);
            const r = await L.openStep3(page, app, c.id);
            await snap(`lv9d-${MODE}-step3`);
            Object.assign(r, await L.answerAll(page, app, {answers: ANSWERS, recommendation: 'Accept Submission'}));
            await snap(`lv9d-${MODE}-submitted`);
            return r;
        });
        if (!NB) await step('review2', async () => {                                                                               // 7
            await signIn(page, c.second.username);
            const r = await L.openStep3(page, app, c.id);
            Object.assign(r, await L.answerAll(page, app, {answers: ANSWERS2, recommendation: 'Accept Submission'}));
            await snap(`lv9d-${MODE}-submitted2`);
            return r;
        });
        await step('tempFolder', async () => {                                                                                    // 8
            await signIn(page, 'dbarnes');
            await L.openWorkflow(page, app, c.id);
            const r = await L.openReviewDetails(page, c.control.name);
            r.download = await L.download(page, app, 'editorPdf', `${MODE}-control-editorPdf`, {log});
            r.ok = await L.pressErrorOk(page);
            await L.closeOpenMenu(page);
            await L.closeReviewDetails(page);
            return r;
        });
        await step('details', async () => {                                                                                       // 9
            await L.openWorkflow(page, app, c.id);
            const r = await L.openReviewDetails(page, c.reviewer.name);
            await snap(`lv9d-${MODE}-review-details`);
            r.shown = await L.answersShown(page, QUESTIONS);
            return r;
        });
        await step('editorXml', async () => {                                                                                     // 10
            const r = await L.download(page, app, 'editorXml', `${MODE}-editorXml`, {log});
            await snap(`lv9d-${MODE}-editorXml`);
            r.answers = xmlAnswers(r.xml);
            r.ok = await L.pressErrorOk(page);
            await L.closeOpenMenu(page);
            return r;
        });
        await step('editorPdf', async () => {                                                                                     // 11
            const r = await L.download(page, app, 'editorPdf', `${MODE}-editorPdf`, {log, pdfReader: pdfs.read});
            await snap(`lv9d-${MODE}-editorPdf`);
            r.ok = await L.pressErrorOk(page);
            await L.closeOpenMenu(page);
            return r;
        });
        await step('modify', async () => {                                                                                        // 12-13
            const r = await L.openModifyReview(page);
            if (!r.offered) return r;
            r.shown = await L.marksIn(L.modifyReview(page), QUESTIONS);
            await snap(`lv9d-${MODE}-modify-open`);
            r.save = await L.saveModifyReview(page);
            await snap(`lv9d-${MODE}-modify-saved`);
            r.close = await L.closeModifyReview(page);
            return r;
        });
        await L.closeReviewDetails(page);
        if (!NB) {
            await step('modify2', async () => {                                                                                   // 14
                await L.openWorkflow(page, app, c.id);
                const r = await L.openReviewDetails(page, c.second.name);
                r.shown = await L.answersShown(page, QUESTIONS);
                await snap(`lv9d-${MODE}-review-details2`);
                Object.assign(r, await L.openModifyReview(page));
                if (r.offered) {
                    r.modifyShown = await L.marksIn(L.modifyReview(page), QUESTIONS);
                    await snap(`lv9d-${MODE}-modify2-open`);
                    r.pick = await L.pickRadio(page, RADIO.question, 'lv9d Gamma');
                    r.save = await L.saveModifyReview(page);
                    await snap(`lv9d-${MODE}-modify2-saved`);
                    r.close = await L.closeModifyReview(page);
                }
                await L.closeReviewDetails(page);
                return r;
            });
            if (o.modify2 && o.modify2.offered) await step('log', async () => {                                                  // 15
                await L.openWorkflow(page, app, c.id);
                const r = await L.activityLogFormChanges(page, QUESTIONS);
                await snap(`lv9d-${MODE}-log`);
                return r;
            });
            await step('own2', async () => {                                                                                      // 16
                await signIn(page, c.second.username);
                const r = await L.ownStep3(page, app, c.id, QUESTIONS);
                await snap(`lv9d-${MODE}-own2-step3`);
                return r;
            });
            await step('letter', async () => {                                                                                    // 17
                await signIn(page, 'dbarnes');
                await L.openWorkflow(page, app, c.id);
                return L.declineLetter(page);
            });
        }
        await step('stored', async () => {
            const rows = sql(app, `SELECT e.element_type,
                    COALESCE((SELECT string_agg(x.locale || '=' || x.setting_value, ' ; ' ORDER BY x.locale) FROM review_form_element_settings x
                        WHERE x.review_form_element_id = e.review_form_element_id AND x.setting_name = 'possibleResponses'), '(no possibleResponses)'),
                    COALESCE((SELECT string_agg(r.review_id || ':' || COALESCE(r.response_type, 'null') || '=' || COALESCE(r.response_value, 'null'), ';')
                        FROM review_form_responses r WHERE r.review_form_element_id = e.review_form_element_id), '(no response)')
                FROM review_form_elements e JOIN review_form_settings fs ON fs.review_form_id = e.review_form_id
                    AND fs.setting_name = 'title' AND fs.setting_value = '${FORM}'
                ORDER BY e.seq`);
            return {rows: String(rows).split('\n').filter(Boolean)};
        });
    } finally {
        await pdfs.close();
        record(`lv9d-facts-${MODE}`, o);
        await idle(page).catch(() => {});
        await close();
    }
});
