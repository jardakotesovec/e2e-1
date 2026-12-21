// PR review round 2 of pkp-lib#13436 (pkp-lib#13917 a7a785c623): the head also changes where a new
// funder or data citation goes. Each add now takes `seq` = the highest + 1 (`Repo::funder()` /
// `Repo::dataCitation()->getNextSeq()`) instead of 0 (funders) or the column default 0 (data
// citations), "Save Order" writes 0, 1, 2… instead of 1, 2, 3…, and data citations sort by id after
// `seq` as funders already did. Spec U43 A7 and U42 A8 (pkp-e2e#876) describe the base: a row added
// after a saved order goes first.
// On PKP's default test dataset (a dataset fleet), `publicknowledge`, as `admin`, on one
// submission's current publication, for funders and then data citations: add A, B, C; save the
// order C, A, B; add D, then E; GET the list after each step (what a reload shows) and the stored
// `seq`. Everything added is deleted at the end.
//   Reset first:  npm run fleet-prep -- --feature pr13917 --dataset 2 --reset --apps ojs
//   Run:          PROBE_FEATURE=pr13917 PROBE_AGENT=order PROBE_RUN=<base|head> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-13917/walk-order.js
// with lib/pkp at the PR head and at its base. Head: C A B D E. Base: E D C A B (D and E at 0).
const {forEachApp, launch, signIn, sql, record, apiAs} = require('../../../probe');

const CTX_TABLE = {ojs: ['journals', 'journal_id'], omp: ['presses', 'press_id'], ops: ['servers', 'server_id']};
const KINDS = {
    funders: {
        table: 'funders', idCol: 'funder_id', fk: 'submission_id',
        body: (label) => ({funder: {name: {en: `Order ${label}`}}, grants: []}),
        label: (item) => (item.name && item.name.en || '').replace(/^Order /, ''),
    },
    dataCitations: {
        table: 'data_citations', idCol: 'data_citation_id', fk: 'publication_id',
        body: (label) => ({title: `Order ${label}`, relationshipType: 'supporting'}),
        label: (item) => String(item.title || '').replace(/^Order /, ''),
    },
};

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk-order.js runs on a dataset fleet');
    const run = process.env.PROBE_RUN || 'run';
    const [table, idCol] = CTX_TABLE[app.name];
    const [submissionId, publicationId] = sql(app, `select s.submission_id, p.publication_id from submissions s
        join publications p on p.publication_id = s.current_publication_id
        join ${table} c on c.${idCol} = s.context_id
        where c.path = 'publicknowledge' and p.status <> 3 order by s.submission_id limit 1`).split('|').map(Number);
    const facts = {app: app.name, run, submissionId, publicationId, kinds: {}};
    const {page, close} = await launch(app);
    try {
        await signIn(page, 'admin');
        await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial`));
        const pub = `submissions/${submissionId}/publications/${publicationId}`;
        for (const [kind, k] of Object.entries(KINDS)) {
            const out = {steps: [], status: []};
            const fkVal = k.fk === 'submission_id' ? submissionId : publicationId;
            const before = Number(sql(app, `select count(*) from ${k.table} where ${k.fk} = ${fkVal}`));
            const ids = {};
            const list = async (step) => {
                const r = await apiAs(page, 'GET', `${pub}/${kind}`);
                const items = (await r.json()).items || [];
                const mine = items.filter((i) => Object.values(ids).includes(i.id));
                const seqs = sql(app, `select ${k.idCol}, seq from ${k.table} where ${k.fk} = ${fkVal} order by ${k.idCol}`)
                    .split('\n').filter(Boolean).map((l) => l.split('|').map(Number));
                const label = Object.fromEntries(Object.entries(ids).map(([l, id]) => [id, l]));
                const entry = {
                    step,
                    order: mine.map((i) => label[i.id]).join(' '),
                    seq: Object.fromEntries(seqs.filter(([id]) => label[id]).map(([id, s]) => [label[id], s])),
                };
                out.steps.push(entry);
                console.log(`[${app.name} ${run}] ${kind.padEnd(13)} ${step.padEnd(22)} order: ${entry.order.padEnd(10)} seq: ${JSON.stringify(entry.seq)}`);
            };
            const add = async (label) => {
                const r = await apiAs(page, 'POST', `${pub}/${kind}`, k.body(label));
                out.status.push(`add ${label} ${r.status()}`);
                const j = await r.json();
                if (r.status() !== 200) throw new Error(`${kind} add ${label}: ${r.status()} ${JSON.stringify(j).slice(0, 200)}`);
                ids[label] = j.id;
            };
            for (const l of ['A', 'B', 'C']) await add(l);
            await list('added A B C');
            const ord = await apiAs(page, 'PUT', `${pub}/${kind}/order`, [ids.C, ids.A, ids.B]);
            out.status.push(`order ${ord.status()}`);
            await list('saved order C A B');
            await add('D');
            await list('added D');
            await add('E');
            await list('added E');
            for (const id of Object.values(ids)) {
                const d = await apiAs(page, 'DELETE', `${pub}/${kind}/${id}`);
                out.status.push(`delete ${id} ${d.status()}`);
            }
            out.othersBefore = before;
            out.othersAfter = Number(sql(app, `select count(*) from ${k.table} where ${k.fk} = ${fkVal}`));
            facts.kinds[kind] = out;
        }
    } finally {
        await close();
    }
    record(`order-${run}-${app.name}`, facts);
});
