// U19 claim check, chunk S13144 — Rule 9's opening (from / until, both days included, the two forms, until before
// from) and 9d, read with a journal's set and a fallback section set "{path}:section-{id}" (a section abbreviated
// "+"; seeded so through the scenario API, the screen's parity shown by sets.js). OJS and OPS; self-contained.
//   PROBE_RUN=r1 PROBE_FEATURE=U19 PROBE_AGENT=ccS13144 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U19/S13144/dates.js
//   (ops the same; PROBE_RUN=r2 for the second run). Entry script of the chunk: sets.js.
const {forEachApp, launch, screen, record, idle, tag, sql} = require('../../../probe');
const {parseOai} = require('../../../pages/OaiPages.js');

const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const day = (off) => new Date(Date.now() + off * 86_400_000).toISOString().slice(0, 10);

forEachApp(async (app) => {
    if (app.name === 'omp') return;
    const isOJS = app.name === 'ojs';
    const t = tag('u19s14d');
    const m = `${t}mgr`;
    const issue = {volume: 1, number: 1, year: 2026};
    await app.api.createContext({tag: t, users: [{username: m, roles: ['manager']}], issues: isOJS ? [{...issue, published: true}] : undefined,
        sections: [{abbrev: 'ART', title: 'Articles'}, {abbrev: '+', title: 'Plus Notes'}]});
    const r1 = await app.api.createSubmission({tag: `${t}a`, context: t, submitter: m, title: `a ${t}`, section: 'ART', published: true, ...(isOJS ? {issue} : {})});
    const r2 = await app.api.createSubmission({tag: `${t}p`, context: t, submitter: m, title: `p ${t}`, section: '+', published: true, ...(isOJS ? {issue} : {})});
    const ctxT = isOJS ? ['journals', 'journal_id'] : ['servers', 'server_id'];
    const plusId = sql(app, `select s.section_id from sections s join ${ctxT[0]} j on j.${ctxT[1]}=s.${ctxT[1]} join section_settings ss on ss.section_id=s.section_id and ss.setting_name='abbrev' where j.path='${t}' and ss.setting_value='+'`).trim();
    const F = {app: app.name, t, subs: [r1.submissionId, r2.submissionId], plusId, reads: {}};
    const {page: V, close} = await launch(app);
    const today = day(0), yest = day(-1), tom = day(1);
    try {
        const set = `${t}:section-${plusId}`;
        const qs = [
            ['plain', ''],
            ['today-today', `&from=${today}&until=${today}`],
            ['from-tomorrow', `&from=${tom}`],
            ['until-yesterday', `&until=${yest}`],
            ['datetime-today', `&from=${today}T00:00:00Z&until=${today}T23:59:59Z`],
            ['mixed-forms', `&from=${today}&until=${today}T23:59:59Z`],
            ['until-before-from', `&from=${today}&until=${yest}`],
        ];
        for (const [setName, setVal] of [['journal', t], ['plus', set]]) {
            for (const [k, q] of qs) {
                const label = `d-${setName}-${k}`;
                const url = app.url(`/index.php/${t}/oai?verb=ListIdentifiers&metadataPrefix=oai_dc&set=${setVal}${q}`);
                const resp = await V.goto(url).catch(() => null);
                await idle(V).catch(() => {});
                const s = await screen(V).catch(() => null);
                const r = await V.request.get(url);
                const p = parseOai(await r.text());
                const out = {url: url.replace(app.baseURL, ''), status: r.status(), viewStatus: resp ? resp.status() : null,
                    error: p.error ? `${p.error.code}: ${p.error.message}` : null,
                    headers: (p.headers || []).map((h) => `${h.deleted ? 'DELETED ' : ''}${h.identifier.replace(/^.*:/, '')} ${h.datestamp} [${h.setSpecs.join(', ')}]`)};
                F.reads[label] = out;
                record(label, {...out, pageText: s && s.text ? flat(s.text.main, 3000) : null, screen: s});
                console.log(`[s14d] [${app.name} ${label}] ${out.status} ${out.error || ''} ${out.headers.join(' | ')}`);
            }
        }
    } finally {
        await close();
    }
    record('s14-dates', F);
});
