// Helpers for the TinyMCE 8 real-page walk (before/after screenshots on the 3.3/3.4 dataset fleets).
// The same script runs on both states; every helper reads the editor through the public API that
// TinyMCE 4, 5 and 8 share (tinymce.get(id), getContainer, getBody, getContent, selection).
const fs = require('fs');
const path = require('path');
const {firefox, webkit} = require('playwright');
const probe = require('../../../probe');

const STATE = process.env.STATE || 'unknown';
const ENGINE = process.env.ENGINE || 'chromium';
const WORD = fs.readFileSync(path.join(__dirname, '../tinymce8-feasibility/paste-word.html'), 'utf8');
const GDOCS = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1a2b3c"><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:700;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">Bold heading</span></p><br /><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;font-weight:400;font-style:italic;vertical-align:baseline;white-space:pre-wrap;">Italic body with </span><a href="https://example.org/" style="text-decoration:none;"><span style="font-size:11pt;color:#1155cc;text-decoration:underline;">a link</span></a><span style="font-size:11pt;vertical-align:super;">2</span></p></b>';

const shots = [];
const facts = {state: STATE, engine: ENGINE, steps: {}};

async function launchAny(app) {
    if (ENGINE === 'chromium') return probe.launch(app);
    const browser = await ({firefox, webkit})[ENGINE].launch();
    const context = await browser.newContext({baseURL: app.baseURL, viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'});
    context.setDefaultNavigationTimeout(90_000);
    const page = await context.newPage();
    return {page, close: () => browser.close()};
}

function watchConsole(page, sink) {
    page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') sink.push(`${m.type()}: ${m.text().slice(0, 240)}`);
    });
    page.on('pageerror', (e) => sink.push(`pageerror: ${String(e.message).slice(0, 240)}`));
}

// The editors on the page, initialized ones only.
async function editors(page) {
    return page.evaluate(() => (window.tinymce ? window.tinymce.get() : []).map((e) => ({
        id: e.id,
        inline: !!e.inline,
        initialized: !!e.initialized,
        readonly: e.mode ? e.mode.isReadOnly() : !!(e.settings && e.settings.readonly),
        dir: e.getBody && e.getBody() ? e.getBody().dir || getComputedStyle(e.getBody()).direction : null,
        height: e.getContainer && e.getContainer() ? e.getContainer().offsetHeight : null,
        version: `${window.tinymce.majorVersion}.${window.tinymce.minorVersion}`,
    })));
}

async function waitEditor(page, match, timeout = 30_000) {
    const id = await page.waitForFunction((m) => {
        const re = new RegExp(m);
        const e = (window.tinymce ? window.tinymce.get() : []).find((x) => re.test(x.id) && x.initialized);
        return e ? e.id : null;
    }, match, {timeout}).then((h) => h.jsonValue());
    await page.evaluate((id) => window.tinymce.get(id).getContainer().setAttribute('data-probe-ed', id), id);
    return id;
}

// The field around an editor (Vue: .pkpFormField; legacy: the section or the container itself).
function fieldOf(page, id) {
    return page.locator(`[data-probe-ed="${id}"]`).locator('xpath=ancestor-or-self::*[contains(@class,"pkpFormField") or contains(@class,"section")][1]');
}

async function shotEl(page, locator, name) {
    const file = path.join(probe.outFile ? path.dirname(probe.outFile('x')) : '.', `${STATE}-${ENGINE}-${name}.png`);
    try {
        await locator.first().scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await locator.first().screenshot({path: file});
    } catch (e) {
        await page.screenshot({path: file});
    }
    shots.push(path.basename(file));
    return file;
}

async function shotPage(page, name, {full = false} = {}) {
    const file = path.join(path.dirname(probe.outFile('x')), `${STATE}-${ENGINE}-${name}.png`);
    await page.screenshot({path: file, fullPage: full});
    shots.push(path.basename(file));
    return file;
}

async function mark(page, id) {
    await page.evaluate((id) => window.tinymce.get(id).getContainer().setAttribute('data-probe-ed', id), id);
}

async function focusEnd(page, id) {
    await mark(page, id);
    await page.evaluate((id) => {
        const e = window.tinymce.get(id);
        e.focus();
        e.selection.select(e.getBody(), true);
        e.selection.collapse(false);
    }, id);
}

async function clearEditor(page, id) {
    await page.evaluate((id) => {
        const e = window.tinymce.get(id);
        e.focus();
        e.selection.select(e.getBody(), true);
    }, id);
    await page.keyboard.press('Delete');
}

async function content(page, id) {
    return page.evaluate((id) => window.tinymce.get(id).getContent(), id);
}

function button(page, id, label) {
    return page.locator(`[data-probe-ed="${id}"] button[aria-label="${label}"], [data-probe-ed="${id}"] [role="button"][aria-label="${label}"]`).first();
}

// Select the last word typed so a link or format applies to it.
async function selectText(page, id, text) {
    await page.evaluate(([id, text]) => {
        const e = window.tinymce.get(id);
        const body = e.getBody();
        const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
            const i = n.data.indexOf(text);
            if (i >= 0) {
                const r = body.ownerDocument.createRange();
                r.setStart(n, i);
                r.setEnd(n, i + text.length);
                e.selection.setRng(r);
                return;
            }
        }
        throw new Error('text not found: ' + text);
    }, [id, text]);
}

// The link dialog through the toolbar button; screenshot the open dialog.
async function linkViaDialog(page, id, text, url, shotName) {
    await mark(page, id);
    await selectText(page, id, text);
    await button(page, id, 'Insert/edit link').click();
    const dlg = page.locator('.tox-dialog').last();
    await dlg.waitFor();
    await dlg.locator('input').first().fill(url);
    if (shotName) await shotEl(page, dlg, shotName);
    await dlg.getByRole('button', {name: 'Save', exact: true}).click();
    await dlg.waitFor({state: 'detached'});
}

async function openAndCancel(page, id, label, shotName) {
    await mark(page, id);
    const b = button(page, id, label);
    if (!(await b.count())) return false;
    await b.click();
    const dlg = page.locator('.tox-dialog').last();
    await dlg.waitFor();
    await page.waitForTimeout(400);
    await shotEl(page, dlg, shotName);
    await dlg.getByRole('button', {name: 'Cancel', exact: true}).click();
    await dlg.waitFor({state: 'detached'});
    return true;
}

async function paste(page, id, html, text) {
    await page.evaluate(([id, html, text]) => {
        const e = window.tinymce.get(id);
        const dt = new DataTransfer();
        if (html !== null) dt.setData('text/html', html);
        dt.setData('text/plain', text);
        e.getBody().dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true}));
    }, [id, html, text]);
    await page.waitForTimeout(500);
}

async function step(name, page, fn) {
    const errs = [];
    const onC = (m) => { if (m.type() === 'error') errs.push(`console: ${m.text().slice(0, 240)}`); };
    const onE = (e) => errs.push(`pageerror: ${String(e.message).slice(0, 240)}`);
    page.on('console', onC);
    page.on('pageerror', onE);
    const rec = {ok: false};
    facts.steps[name] = rec;
    try {
        Object.assign(rec, (await fn(rec)) || {});
        rec.ok = true;
    } catch (e) {
        rec.error = String(e.stack || e).slice(0, 900);
        await shotPage(page, `${name}-ERROR`).catch(() => {});
    } finally {
        page.off('console', onC);
        page.off('pageerror', onE);
        rec.errors = [...new Set(errs)].slice(0, 20);
    }
}

function done(app) {
    facts.shots = shots;
    probe.record(`walk-${STATE}-${ENGINE}${process.env.STEPS ? '-' + process.env.STEPS.replace(/,/g, '_') : ''}`, facts, {merge: false});
}

module.exports = {mark, STATE, ENGINE, WORD, GDOCS, facts, launchAny, watchConsole, editors, waitEditor, fieldOf, shotEl, shotPage,
    focusEnd, clearEditor, content, button, selectText, linkViaDialog, openAndCancel, paste, step, done};
