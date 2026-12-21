// Helpers for walk.js (pkp/pkp-lib#14058): the Native XML Plugin's issue export and import, and
// the Sections tab's Word Count box. The response watcher is copied from
// sync/ojs-6229/lib.js so this folder stands alone. Requiring this file runs nothing.
const path = require('path');
const {screen, shot, record} = require('../../../probe');

const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');

/** Replace the install's own directory in a text with "…", so a record names files by their place in the app. */
function trimRoot(app, text) {
    const root = path.resolve(app.root);
    return text == null ? text : String(text).split(root).join('…');
}

/** Record a screen (install directory trimmed) and a picture. */
async function snap(app, page, name) {
    const s = JSON.parse(trimRoot(app, JSON.stringify(await screen(page))));
    record(name, s);
    await shot(page, name).catch(() => {});
    return s;
}

/** Every non-asset response of 400 or more, and the Native XML import/export answers. */
function watch(page) {
    const seen = [];
    page.on('response', (r) => {
        if (/\.(js|css|png|svg|woff2?)(\?|$)/.test(r.url())) return;
        if (r.status() < 400 && !/NativeImportExportPlugin\/(import|export)/.test(r.url())) return;
        seen.push({method: r.request().method(), url: rel(r.url()).replace(/csrfToken=[^&]+/, 'csrf').replace(/temporaryFileId=\d+/, 'temporaryFileId=…').slice(0, 160), status: r.status()});
    });
    return seen;
}

/** A results panel: its text and its list lines. */
async function readPanel(app, panel) {
    return {
        text: trimRoot(app, flat(await panel.innerText())),
        lines: (await panel.getByRole('listitem').allInnerTexts()).map((l) => trimRoot(app, flat(l, 400))),
    };
}

/** The "Import" tab: upload `file`, press "Import"; the results panel as read. */
async function importOnScreen(app, tool, file) {
    await tool.goto();
    await tool.openTab('Import');
    await tool.upload(file);
    const panel = await tool.pressImport();
    return readPanel(app, panel);
}

/** Settings › Journal › "Sections": open the row `title`'s "Edit" window and read its Word Count box. */
async function wordCountOnScreen(page, contextPath, title) {
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const tab = new SectionsTab(page, contextPath);
    await tab.goto();
    const win = await tab.openEdit(title);
    const value = await win.box('wordCount').inputValue();
    await win.cancel().catch(() => {});
    return value;
}

/** A one-issue Native XML file with no articles and one new section; `wordCount` null leaves the attribute out. */
function newSectionIssueXml({volume, title, abbrev, wordCount}) {
    const wc = wordCount == null ? '' : ` abstract_word_count="${wordCount}"`;
    return `<?xml version="1.0" encoding="utf-8"?>
<issues xmlns="http://pkp.sfu.ca" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <issue published="0" current="0" access_status="1">
    <issue_identification>
      <volume>${volume}</volume>
      <number>1</number>
      <year>2026</year>
    </issue_identification>
    <sections>
      <section ref="${abbrev}" seq="3" editor_restricted="0" meta_indexed="1" meta_reviewed="1" abstracts_not_required="0" hide_title="0" hide_author="0"${wc}>
        <abbrev locale="en">${abbrev}</abbrev>
        <title locale="en">${title}</title>
      </section>
    </sections>
    <articles/>
  </issue>
</issues>
`;
}

module.exports = {flat, rel, trimRoot, snap, watch, readPanel, importOnScreen, wordCountOnScreen, newSectionIssueXml};
