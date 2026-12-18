/**
 * @file shared/playwright/checks/sync/pkp-lib-13421/walk.js
 *
 * PR review of pkp/pkp-lib#13421 (pkp-lib#14070 stable-3_4_0, #14071
 * stable-3_5_0, #14072 main): `Repo::doi()->isDuplicate($doi, $excludeDoiId)`
 * tested `$ids->has($excludeDoiId)` on `DAO::getIds()`, a plucked list
 * whose ids are values, so the DOI being edited was never left out and an
 * unchanged value was refused as "already in use". The fix tests
 * `contains()`.
 *
 * Per app, through the REST API the DOIs page uses (`api/v1/dois`), as the
 * installer's `admin` on two scratch contexts A and B (the scenarios API;
 * lineScratchContext on 3.4):
 *   setup        A: POST dois {a}, POST dois {b}; B: POST dois {x}
 *   self         A: PUT dois/<a> {doi: a}       -> 200 after the fix (400 before)
 *   other        A: PUT dois/<b> {doi: a}       -> 400 both refs (real duplicate)
 *   add-dup      A: POST dois {doi: a}          -> 400 both refs (no exclude id)
 *   cross        A: PUT dois/<a> {doi: x}       -> 400 both refs (B's DOI)
 *   changed      A: PUT dois/<b> {doi: b2}      -> 200 both refs
 *   two-rows     a second dois row with a's value inserted in SQL, then
 *                A: PUT dois/<a> {doi: a}       -> 400 both refs (count 2)
 * plus the dois rows and the server log lines the walk wrote.
 *
 *   npm run fleet-prep -- --feature sync --apps ojs,omp,ops
 *   PROBE_FEATURE=sync PROBE_AGENT=w13421 PROBE_RUN=<ref> \
 *     node bin/probe.js all shared/playwright/checks/sync/pkp-lib-13421/walk.js
 *   (PKP_E2E_LINE=stable-3_5_0 in front of both for the 3.5 line)
 */
const {
  forEachApp,
  launch,
  signIn,
  record,
  idle,
  sql,
  tag,
  serverLog,
  apiAs,
  lineScratchContext,
} = require("../../../probe");

forEachApp(async (app) => {
  const { page, close } = await launch(app);
  const log = serverLog(app);
  const from = log.mark();
  const run = process.env.PROBE_RUN || "run";
  const cases = [];
  try {
    await signIn(page, "admin");
    // main and 3.5 seed through the scenarios API; 3.4 and 3.3 through the admin's screens
    const scratch = async () => {
      if (app.line && /stable-3_[34]_0/.test(app.line))
        return lineScratchContext(app, page);
      const t = tag("c13421");
      const ctx = await app.api.createContext({ tag: t });
      const p =
        (ctx &&
          (ctx.path || ctx.urlPath || (ctx.context && ctx.context.path))) ||
        t;
      const { table, id } = app.contextTables;
      return {
        path: p,
        contextId: Number(
          sql(app, `select ${id} from ${table} where path = '${p}'`).trim(),
        ),
      };
    };
    const a = await scratch();
    const b = await scratch();
    const open = async (ctx) => {
      current = ctx;
      await page.goto(
        app.url(`/index.php/${ctx.path}/management/settings/context`),
      );
      await idle(page);
    };
    // 3.4 pages carry no pkp.context.apiBaseUrl: the address is the context's own api/v1
    let current = null;
    const send = async (method, p, body) => {
      if (!(app.line && /stable-3_[34]_0/.test(app.line)))
        return apiAs(page, method, p, body);
      const csrfToken = await page.evaluate(() => {
        const pkp = window.pkp || (window.$ || {}).pkp;
        return (pkp && pkp.currentUser && pkp.currentUser.csrfToken) || null;
      });
      return page.request.fetch(
        app.url(`/index.php/${current.path}/api/v1/${p}`),
        {
          method,
          headers: { "X-Csrf-Token": csrfToken },
          ...(body === undefined ? {} : { data: body }),
          failOnStatusCode: false,
        },
      );
    };
    const call = async (name, method, p, body, want) => {
      const r = await send(method, p, body);
      let json = null;
      try {
        json = await r.json();
      } catch {
        json = { raw: (await r.text()).slice(0, 300) };
      }
      const c = { name, method, path: p, body, status: r.status(), json, want };
      c.ok = want.includes(r.status());
      cases.push(c);
      console.log(
        `[case] ${app.name} ${run} ${name}: ${method} ${p} ${JSON.stringify(body)} -> ${r.status()} ${JSON.stringify(json).slice(0, 200)}`,
      );
      return json;
    };
    const t = tag("d13421");
    const va = `10.99999/${t}-a`;
    const vb = `10.99999/${t}-b`;
    const vx = `10.99999/${t}-x`;

    await open(b);
    const x = await call("setup-x", "POST", "dois", { doi: vx }, [200]);
    await open(a);
    const da = await call("setup-a", "POST", "dois", { doi: va }, [200]);
    const db = await call("setup-b", "POST", "dois", { doi: vb }, [200]);
    if (!da.id || !db.id || !x.id) throw new Error("setup POST dois failed");

    await call("self", "PUT", `dois/${da.id}`, { doi: va }, [200]);
    await call("other", "PUT", `dois/${db.id}`, { doi: va }, [400]);
    await call("add-dup", "POST", "dois", { doi: va }, [400]);
    await call("cross", "PUT", `dois/${da.id}`, { doi: vx }, [400]);
    await call("changed", "PUT", `dois/${db.id}`, { doi: `${vb}2` }, [200]);
    sql(
      app,
      `insert into dois (context_id, doi, status) values (${a.contextId}, '${va}', 1)`,
    );
    await call("two-rows", "PUT", `dois/${da.id}`, { doi: va }, [400]);

    const rows = sql(
      app,
      `select doi_id, context_id, doi, status from dois where doi like '10.99999/${t}-%' order by doi_id`,
    );
    record(`cases-${run}`, {
      app: app.name,
      line: app.line || "main",
      run,
      contexts: { a: a.contextId, b: b.contextId },
      cases,
      rows: rows.split("\n"),
      serverLog: log.since(from),
    });
    console.log(`[rows] ${app.name} ${run}\n${rows}`);
    console.log(
      `[verdict] ${app.name} ${run}: ${cases.map((c) => `${c.name}=${c.status}${c.ok ? "" : "(!)"}`).join(" ")}`,
    );
  } finally {
    await close();
  }
});
