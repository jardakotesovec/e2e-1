// PR review of the Composer dependency update into stable-3_5_0 (pkp-lib#14061, ojs#6294, omp#2677,
// ops#1606, citationStyleLanguage#176): laravel 12.65 -> 12.77, smarty 4.5.5 -> 4.6.1, htmlpurifier
// 4.18 -> 4.19.1, carbon, symfony 7.4.x, guzzle, flysystem, commonmark, phpmailer 6.9.3 -> 6.12.0 and
// ~100 more; the PayPal plugin's own lock in OJS and OMP.
//
// The 3.5 suite covers review rounds only, so this walks a broad set of pages, signed out and as the
// site administrator, and records per page the HTTP status, the normalised HTML of the page and the
// server-log lines (errors, warnings, deprecations) it caused. Run it at the PR heads and again with
// the base lock files installed (same database), then diff the two folders:
//
//   PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature cu-3_5-ds --dataset 1 --reset
//   CU_TAG=head PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=cu-3_5-ds PROBE_AGENT=crawl node bin/probe.js all shared/playwright/checks/sync/pkp-lib-14061/crawl.js
//   (install the base locks: lib/pkp, plugins/paymethod/paypal; see the review's sync-log entry)
//   CU_TAG=base … the same
//   diff -r .reports/cu-3_5-ds/crawl/base .reports/cu-3_5-ds/crawl/head
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, record, serverLog, sql} = require('../../../probe');

const TAG = process.env.CU_TAG || 'head';

const PAGES = {
    common: {
        anon: [
            '/index.php/index', '/index.php/C', '/index.php/C/about', '/index.php/C/about/submissions',
            '/index.php/C/about/editorialMasthead', '/index.php/C/about/contact', '/index.php/C/about/privacy',
            '/index.php/C/announcement', '/index.php/C/search/search?query=the', '/index.php/C/search/search?query=%C3%A9tude',
            '/index.php/C/user/register', '/index.php/C/login', '/index.php/C/login/lostPassword',
            '/index.php/C/information/readers', '/index.php/C/information/authors',
            '/index.php/C/oai?verb=Identify', '/index.php/C/oai?verb=ListMetadataFormats',
            '/index.php/C/oai?verb=ListRecords&metadataPrefix=oai_dc', '/index.php/C/sitemap',
            '/index.php/C/gateway/plugin/WebFeedGatewayPlugin/atom', '/index.php/C/gateway/plugin/WebFeedGatewayPlugin/rss2',
            '/index.php/C/fr_CA', '/index.php/C/fr_CA/about/editorialMasthead', '/index.php/C/fr_CA/search/search?query=the',
            '/index.php/C/nosuchpage', '/index.php/C/api/v1/contexts', '/index.php/C/api/v1/_dois?count=1',
        ],
        admin: [
            '/index.php/C/submissions', '/index.php/C/dashboard/editorial', '/index.php/C/dashboard/mySubmissions',
            '/index.php/C/management/settings/context', '/index.php/C/management/settings/website',
            '/index.php/C/management/settings/workflow', '/index.php/C/management/settings/distribution',
            '/index.php/C/management/settings/access', '/index.php/C/management/settings/announcements',
            '/index.php/C/management/tools/index', '/index.php/C/management/importexport',
            '/index.php/C/management/importexport/plugin/NativeImportExportPlugin',
            '/index.php/C/stats/publications/publications', '/index.php/C/stats/editorial/editorial',
            '/index.php/C/stats/users/users', '/index.php/C/stats/counterR5/counterR5', '/index.php/C/dois',
            '/index.php/C/user/profile', '/index.php/C/user/profile/notificationSettings', '/index.php/C/user/profile/apiSettings',
            '/index.php/C/notification', '/index.php/C/invitation', '/index.php/index/admin', '/index.php/index/admin/settings',
            '/index.php/index/admin/contexts', '/index.php/index/admin/jobs', '/index.php/index/admin/failedJobs',
            '/index.php/C/api/v1/submissions?count=5', '/index.php/C/api/v1/users?count=5',
            '/index.php/C/api/v1/stats/publications?dateStart=2000-01-01', '/index.php/C/api/v1/stats/editorial',
            '/index.php/C/api/v1/emailTemplates?count=3', '/index.php/C/api/v1/mailables', '/index.php/C/api/v1/announcements',
            '/index.php/C/api/v1/stats/sushi/r51/reports/pr?begin_date=2020-01&end_date=2026-11',
        ],
    },
    ojs: {
        anon: ['/index.php/C/issue/archive', '/index.php/C/issue/current'],
        admin: ['/index.php/C/manageIssues', '/index.php/C/payments', '/index.php/C/subscriptions/individual', '/index.php/C/api/v1/issues?count=3'],
    },
    omp: {
        anon: ['/index.php/C/catalog', '/index.php/C/catalog/newReleases'],
        admin: ['/index.php/C/manageCatalog', '/index.php/C/payments', '/index.php/C/api/v1/_submissions?count=3'],
    },
    ops: {anon: ['/index.php/C/preprints'], admin: []},
};

const norm = (html) =>
    html
        .replace(/(csrfToken|csrf_token)(["'=:\s]+)[0-9a-f]{20,}/gi, '$1$2X')
        .replace(/name="csrfToken" value="[^"]*"/g, 'name="csrfToken" value="X"')
        .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, 'TIME')
        .replace(/[?&](v|ver|_)=[0-9a-z.]+/gi, '')
        .replace(/("|=)[0-9a-f]{32,64}("|&)/g, '$1HASH$2')
        .replace(/<responseDate>[^<]*<\/responseDate>/g, '<responseDate/>')
        .replace(/<(updated|lastBuildDate|pubDate|dc:date|lastmod)>[^<]*</g, '<$1>T<')
        .replace(/id="[a-z]+-[0-9a-z]{6,}"/gi, 'id="ID"')
        .replace(/\b(cy|data-v)-[0-9a-f]{6,}/g, '$1-X');

forEachApp(async (app) => {
    const out = path.join(process.cwd(), '.reports', process.env.PROBE_FEATURE, process.env.PROBE_AGENT, TAG, app.name);
    fs.mkdirSync(out, {recursive: true});
    // A published submission and its first galley, for the reading pages and citation formats.
    const pub = sql(app, `select s.submission_id, p.publication_id, ${app.name === 'ojs' ? 'p.issue_id' : '0'} from submissions s join publications p on p.publication_id = s.current_publication_id where s.status = 3 order by s.submission_id limit 1`).split('|');
    const [sid, , issueId] = pub;
    const q = `submissionId=${sid}${app.name === 'ojs' ? `&issueId=${issueId}` : ''}`;
    const extra = {
        ojs: [`/index.php/C/article/view/${sid}`, `/index.php/C/fr_CA/article/view/${sid}`, `/index.php/C/issue/view/1`, '/index.php/C/fr_CA/issue/archive'],
        omp: [`/index.php/C/catalog/book/${sid}`, `/index.php/C/fr_CA/catalog/book/${sid}`, '/index.php/C/fr_CA/catalog'],
        ops: [`/index.php/C/preprint/view/${sid}`, `/index.php/C/fr_CA/preprint/view/${sid}`, '/index.php/C/fr_CA/preprints'],
    }[app.name];
    const csl = [`/index.php/C/citationstylelanguage/get/apa?${q}`, `/index.php/C/citationstylelanguage/get/chicago-author-date?${q}`,
        `/index.php/C/citationstylelanguage/download/ris?${q}`, `/index.php/C/citationstylelanguage/download/bibtex?${q}`];
    const lists = {
        anon: [...PAGES.common.anon, ...PAGES[app.name].anon, ...extra, ...csl],
        admin: [...PAGES.common.admin, ...PAGES[app.name].admin, `/index.php/C/dashboard/editorial?workflowSubmissionId=${sid}`],
    };
    const log = serverLog(app, {match: /Deprecated|Warning|Notice|Fatal|Exception|Error|\[5\d\d\]/});
    const summary = [];
    const {page, close} = await launch(app);
    try {
        for (const who of ['anon', 'admin']) {
            if (who === 'admin') await signIn(page, 'admin');
            for (const p of lists[who]) {
                const url = app.url(p.replace('/C/', `/${app.contextPath}/`).replace(/\/C$/, `/${app.contextPath}`));
                const from = log.mark();
                let status = null, html = '', err = null;
                try {
                    const resp = await page.goto(url, {waitUntil: 'load'});
                    status = resp ? resp.status() : null;
                    await page.waitForTimeout(800);
                    const ct = resp ? (resp.headers()['content-type'] || '') : '';
                    html = /html/.test(ct) ? await page.content() : (resp ? await resp.text().catch(() => '') : '');
                } catch (e) {
                    err = String(e.message || e).split('\n')[0];
                    if (/Download is starting/.test(err)) {
                        // A file answer (RIS, BibTeX): read it through the page's own session instead.
                        const r = await page.request.get(url);
                        status = r.status();
                        html = await r.text();
                        err = null;
                    }
                }
                const lines = log.since(from).map((l) => l.replace(/^\[[^\]]*\]\s*/, '').slice(0, 300));
                const name = `${who}-${p.replace(/^\/index\.php\//, '').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 120)}`;
                fs.writeFileSync(path.join(out, `${name}.html`), norm(html));
                summary.push({who, path: p, status, err, bytes: html.length, log: lines});
            }
        }
        // The review export (mpdf for the PDF), as the administrator: the first completed review.
        const [rSub, rId] = sql(app, `select submission_id, review_id from review_assignments where date_completed is not null order by review_id limit 1`).split('|');
        if (rId) {
            for (const kind of ['pdf', 'xml']) {
                const api = app.url(`/index.php/${app.contextPath}/api/v1/reviews/${rSub}/${rId}/export-${kind}?authorFriendly=0`);
                const from = log.mark();
                const r = await page.request.get(api);
                const body = await r.json().catch(() => ({}));
                let file = {status: null};
                if (body.temporaryFileId) {
                    const f = await page.request.get(app.url(`/index.php/${app.contextPath}/api/v1/reviews/${rSub}/exports/${body.temporaryFileId}`));
                    const buf = await f.body();
                    const txt = buf.toString('latin1');
                    file = {status: f.status(), bytes: buf.length, head: txt.slice(0, 8), pages: (txt.match(/\/Type\s*\/Page[^s]/g) || []).length};
                    fs.writeFileSync(path.join(out, `review-export.${kind}`), kind === 'xml' ? norm(buf.toString('utf8')) : `${JSON.stringify({...file, bytes: undefined})}\n`);
                }
                summary.push({who: 'admin', path: `review export-${kind} ${rSub}/${rId}`, status: r.status(), err: body.error || null, file, log: log.since(from)});
            }
        }
        await signOut(page).catch(() => {});
    } finally {
        fs.writeFileSync(path.join(out, '_summary.json'), JSON.stringify(summary, null, 1));
        record(`crawl-${TAG}-${app.name}`, {pages: summary.length, non200: summary.filter((s) => s.status !== 200).map((s) => `${s.who} ${s.path} ${s.status} ${s.err || ''}`), logged: summary.filter((s) => s.log.length)});
        await close();
    }
});
