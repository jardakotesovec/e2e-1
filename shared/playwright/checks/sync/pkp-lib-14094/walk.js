// PR review of pkp-lib#13995 (pkp-lib#14094, googleScholar#45, ojs#6309; ore: pkp-lib#14095, ojs#6310):
// the public JATS XML address in the sitemap, as "citation_xml_url" and on the article page. OJS only,
// on PKP's default dataset.
//   MODE=change (once per fleet, before the reads): as admin, "Enable JATS XML Download" through the
//     route the screen calls (PUT …/jats/visibility) on
//       sub 17's current publication (published, no uploaded JATS file: the default JATS);
//       sub 1's current publication (published) and its draft second version.
//   MODE=read (default, at any ref): the sitemap signed out, every JATS entry downloaded; each
//     published article page's "citation_xml_url" and "JATS XML" link compared with the sitemap;
//     sub 1's draft version's JATS address asked for signed out.
// Reset first: npm run fleet-prep -- --feature pr13995 --dataset --reset
// Run: PROBE_FEATURE=pr13995 PROBE_RUN=<label> MODE=<change|read> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-14094/walk.js
//      (PKP_E2E_LINE=ore in front for the ore line)
// Seen 2026-12-21, round 1, the same facts on main (heads f5bf224b13, 02edef6513, ae3804faa9) and on ore
// (80f9558a0b, 02edef6513, 104e9cbfac): the sitemap gains two entries, /api/v1/submissions/17/publications/18/
// jats/download and …/1/publications/1/jats/download, each right after its article's page and galleys, both 200
// application/xml with an <article> root; each article page's "citation_xml_url" is the same address as its
// "JATS XML" link; sub 1's draft version 2 (visibility ticked too) is in neither, its address 403 signed out.
// At ore's tip 0a5beda7d3 (f09af4d2f5, f92570ef41), the same database: no JATS entry, no tag, the links as at the
// heads. Settings stored as '1' (PostgreSQL). ore/pkp-lib-13912/imports.php on googleScholar at the ore head: 9
// imports, none missing; no "Instantiation" line in the server log.
const {forEachApp, launch, signIn, idle, apiAs, sql} = require('../../../probe');

const rel = (u, app) => String(u).replace(/^https?:\/\/[^/]+/, '').replace(`/index.php/${app.contextPath}`, '');
const pubs = (app, id) => sql(app, `select publication_id||':'||status from publications where submission_id=${id} order by publication_id`).split(/\s+/).filter(Boolean);
const cur = (app, id) => Number(sql(app, `select current_publication_id from submissions where submission_id=${id}`));

async function change(app, page) {
    await signIn(page, 'admin', {password: 'admin', contextPath: app.contextPath});
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial`));
    await idle(page).catch(() => {});
    const call = async (m, p, b) => {
        const r = await apiAs(page, m, p, b);
        const j = await r.json().catch(() => ({}));
        console.log(`[fact] ${app.name} ${m} ${p} -> ${r.status()} ${JSON.stringify(j).slice(0, 160)}`);
    };
    await call('PUT', `submissions/17/publications/${cur(app, 17)}/jats/visibility`, {jatsPublicVisibility: true});
    for (const p of pubs(app, 1)) {
        await call('PUT', `submissions/1/publications/${p.split(':')[0]}/jats/visibility`, {jatsPublicVisibility: true});
    }
    console.log(`[fact] ${app.name} stored: ${sql(app, "select publication_id||'='||setting_value from publication_settings where setting_name='jatsPublicVisibility' order by publication_id").replace(/\s+/g, ' ')}`);
}

async function read(app, page) {
    const fact = (k, v) => console.log(`[fact] ${app.name} ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
    fact('publications of sub 1 (id:status)', pubs(app, 1));
    fact('current publication of sub 1 / 17', [cur(app, 1), cur(app, 17)]);
    const res = await page.request.get(app.url(`/index.php/${app.contextPath}/en/sitemap`));
    const locs = [...(await res.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
    const jats = locs.filter((l) => /\/jats\/download$/.test(l));
    fact('sitemap', {status: res.status(), entries: locs.length, jatsEntries: jats.map((l) => rel(l, app))});
    for (const l of jats) {
        const r = await page.request.get(l, {failOnStatusCode: false});
        const body = await r.text();
        fact('jats entry', `${rel(l, app)} -> ${r.status()} ${(r.headers()['content-type'] || '').split(';')[0]} ${r.headers()['content-disposition'] || ''} root=${(body.match(/<(article|error)\b/) || [])[1] || body.slice(0, 60)}`);
    }
    const items = locs.filter((l) => /\/article\/view\/[^/]+$/.test(l));
    const rows = [];
    for (const l of items) {
        const html = await (await page.request.get(l)).text();
        const meta = (html.match(/<meta name="citation_xml_url" content="([^"]*)"/) || [])[1];
        const link = (html.match(/<a[^>]*href="([^"]*jats\/download)"[^>]*>/) || [])[1];
        rows.push(`${rel(l, app)} meta=${meta ? rel(meta, app) : '-'} link=${link ? rel(link.replace(/&amp;/g, '&'), app) : '-'}`);
    }
    fact('article pages', rows);
    const plain = new Set(jats.map((l) => rel(l, app).replace(/^\/[a-z]{2}(_[A-Z]{2})?\//, '/')));
    const metas = rows.map((r) => r.match(/meta=(\S+)/)[1]).filter((m) => m !== '-');
    fact('meta not in sitemap', metas.filter((m) => !plain.has(m.replace(/^\/[a-z]{2}(_[A-Z]{2})?\//, '/'))));
    // Every version page of sub 1 (signed out): the "JATS XML" link and the tag
    for (const p of pubs(app, 1)) {
        const [id, status] = p.split(':');
        const r = await page.request.get(app.url(`/index.php/${app.contextPath}/en/article/view/1/version/${id}`), {failOnStatusCode: false});
        const html = await r.text();
        const link = (html.match(/<a[^>]*href="([^"]*jats\/download)"[^>]*>/) || [])[1];
        const meta = (html.match(/<meta name="citation_xml_url" content="([^"]*)"/) || [])[1];
        fact(`sub 1 version ${id} (status ${status}) page`, `${r.status()} link=${link ? rel(link, app) : '-'} meta=${meta || '-'}`);
        const d = await page.request.get(app.url(`/index.php/${app.contextPath}/api/v1/submissions/1/publications/${id}/jats/download`), {failOnStatusCode: false, maxRedirects: 0});
        fact(`sub 1 version ${id} JATS download signed out`, `${d.status()} ${(d.headers()['content-type'] || '').split(';')[0]}`);
    }
}

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset --reset)');
    if (app.name !== 'ojs') return;
    const {page, close} = await launch(app);
    try {
        if (process.env.MODE === 'change') await change(app, page);
        else await read(app, page);
    } finally {
        await close();
    }
});
