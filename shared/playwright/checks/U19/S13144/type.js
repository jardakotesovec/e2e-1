// U19 claim check, chunk S13144 — Settings bullet 11's second half: the section window's "Identify items published
// in this section as a(n)" ("…posted…" on OPS), typed and saved on screen, read in the section's record (OJS: Dublin
// Core "Resource Type" and MARC 655; OPS: Dublin Core, where the spec says it changes nothing). The section is
// abbreviated "+" so the record sits in a fallback set. OJS and OPS; self-contained. Entry script: sets.js.
//   PROBE_RUN=r1 PROBE_FEATURE=U19 PROBE_AGENT=ccS13144 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U19/S13144/type.js
//   (ops the same; PROBE_RUN=r2 for the second run)
const {forEachApp, launch, signIn, screen, record, idle, tag} = require('../../../probe');
const {parseOai} = require('../../../pages/OaiPages.js');

const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    if (app.name === 'omp') return;
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const isOJS = app.name === 'ojs';
    const t = tag('u19s14y');
    const m = `${t}mgr`;
    const issue = {volume: 1, number: 1, year: 2026};
    await app.api.createContext({tag: t, users: [{username: m, roles: ['manager']}], issues: isOJS ? [{...issue, published: true}] : undefined,
        sections: [{abbrev: 'ART', title: 'Articles'}, {abbrev: '+', title: 'Plus Notes'}]});
    const r = await app.api.createSubmission({tag: `${t}p`, context: t, submitter: m, title: `p ${t}`, section: '+', published: true, ...(isOJS ? {issue} : {})});
    const F = {app: app.name, t, sub: r.submissionId, reads: {}};
    const {page, close} = await launch(app);
    page.setDefaultTimeout(30_000);
    const read = async (label, qs) => {
        const url = app.url(`/index.php/${t}/oai?${qs}`);
        const resp = await page.goto(url).catch(() => null);
        await idle(page).catch(() => {});
        const s = await screen(page).catch(() => null);
        const x = await (await page.request.get(url)).text();
        const p = parseOai(x);
        const out = {status: resp ? resp.status() : null, error: p.error ? p.error.code : null,
            setSpecs: (p.headers || []).map((h) => h.setSpecs.join(',')),
            dcTypes: [...x.matchAll(/<dc:type[^>]*>([^<]*)<\/dc:type>/g)].map((y) => y[1]),
            marc655: [...x.matchAll(/<(?:marc:)?datafield[^>]*tag="655"[^>]*>([\s\S]*?)<\/(?:marc:)?datafield>/g)].map((y) => flat(y[1].replace(/<[^>]+>/g, ' '), 120))};
        F.reads[label] = out;
        record(label, {...out, pageText: s && s.text ? flat(s.text.main, 4000) : null, screen: s});
        console.log(`[s14y] [${app.name} ${label}] ${JSON.stringify(out)}`);
    };
    const kind = isOJS ? 'article' : 'preprint';
    try {
        const rid = parseOai(await (await page.request.get(app.url(`/index.php/${t}/oai?verb=Identify`))).text()).identify.repositoryIdentifier;
        const id = `oai:${rid}:${kind}/${r.submissionId}`;
        await read('y-before-dc', `verb=GetRecord&metadataPrefix=oai_dc&identifier=${id}`);
        await signIn(page, m, {contextPath: t});
        const tab = new SectionsTab(page, t, {locale: 'en'});
        await tab.goto();
        const win = await tab.openEdit('Plus Notes');
        const label = flat(await win.form().getByText(/^Identify items/).first().innerText().catch(() => null));
        await win.type('identifyType[en]', 'Field Note');
        const saved = await win.saveAndClose();
        const s = await screen(page);
        record('y-saved', s);
        F.save = {label, status: saved.status(), notices: s.notices};
        console.log('[s14y] save', JSON.stringify(F.save));
        const {signOut} = require('../../../probe');
        await signOut(page).catch(() => {});
        await read('y-after-dc', `verb=GetRecord&metadataPrefix=oai_dc&identifier=${id}`);
        if (isOJS) await read('y-after-marcxml', `verb=GetRecord&metadataPrefix=marcxml&identifier=${id}`);
    } catch (e) {
        F.error = flat(e.stack || e.message, 1200);
        console.log('[s14y] ERROR', F.error);
    } finally {
        await close();
    }
    record('s14-type', F);
});
