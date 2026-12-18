/**
 * @file shared/playwright/checks/sync/pkp-lib-13421/versions.js
 *
 * PR review of pkp/pkp-lib#13421: the edit path with a pub object
 * (`PUT api/v1/dois/{id}` with `pubObjectType`/`pubObjectId`, what the DOIs
 * page sends when "DOI Versioning" is "Yes") clones the DOI row with the
 * value sent, moves the object's minor versions onto the clone, and deletes
 * the old row only when no other publication still has it. Validation runs
 * first, against the old row's id. With the fix an unchanged value passes
 * that check, so when another major version still shares the row (versions
 * made while "DOI Versioning" was "No") the clone is a second row with the
 * same DOI.
 *
 * Per app, the installer's `admin` on a scratch context (the scenarios API;
 * on 3.4 lineScratchContext and a bare submission row),
 * two submissions, each with publications 1.0 and 2.0 sharing one DOI row
 * (POST dois, then the publications' rows set in SQL, as "No" leaves them):
 *   v-same     PUT dois/<D1> {doi: <its value>, pubObjectType: publication,
 *              pubObjectId: <2.0>}                       -> 400 before (self
 *              duplicate); after: read the dois rows
 *   v-self     PUT dois/<D1> {doi: <its value>}          -> the row's own value
 *              again, no pub object
 *   v-changed  PUT dois/<D2> {doi: <new value>, pubObjectType: publication,
 *              pubObjectId: <2.0>}                       -> 200 both refs (the
 *              intended split: 1.0 keeps D2, 2.0 a new row)
 * plus the dois rows, each publication's doi_id and the server log lines.
 *
 *   PROBE_FEATURE=sync PROBE_AGENT=w13421 PROBE_RUN=<ref> \
 *     node bin/probe.js all shared/playwright/checks/sync/pkp-lib-13421/versions.js
 *   (PKP_E2E_LINE=stable-3_5_0 in front for the 3.5 line)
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
  const staged0 = () =>
    sql(
      app,
      `select count(*) from information_schema.columns where table_name = 'publications' and column_name = 'version_major'`,
    ).trim() !== "0";
  const { page, close } = await launch(app);
  const log = serverLog(app);
  const from = log.mark();
  const run = process.env.PROBE_RUN || "run";
  const cases = [];
  try {
    await signIn(page, "admin");
    // 3.4 has no scenarios API: the context through the admin's screens, the
    // submission a bare row (the DOI edit reads only its publications)
    const old = Boolean(app.line && /stable-3_[34]_0/.test(app.line));
    let t = tag("v13421");
    let cid;
    if (old) {
      const ctx = await lineScratchContext(app, page);
      t = ctx.path;
      cid = ctx.contextId;
    } else {
      await app.api.createContext({
        tag: t,
        users: [{ username: `${t}aut`, roles: ["author"] }],
      });
      const { table, id } = app.contextTables;
      cid = Number(
        sql(app, `select ${id} from ${table} where path = '${t}'`).trim(),
      );
    }
    const send = async (method, p, body) => {
      if (!old) return apiAs(page, method, p, body);
      const csrfToken = await page.evaluate(() => {
        const pkp = window.pkp || (window.$ || {}).pkp;
        return (pkp && pkp.currentUser && pkp.currentUser.csrfToken) || null;
      });
      return page.request.fetch(app.url(`/index.php/${t}/api/v1/${p}`), {
        method,
        headers: { "X-Csrf-Token": csrfToken },
        ...(body === undefined ? {} : { data: body }),
        failOnStatusCode: false,
      });
    };
    const call = async (name, method, p, body) => {
      const r = await send(method, p, body);
      let json = null;
      try {
        json = await r.json();
      } catch {
        json = { raw: (await r.text()).slice(0, 300) };
      }
      cases.push({ name, method, path: p, body, status: r.status(), json });
      console.log(
        `[case] ${app.name} ${run} ${name}: ${method} ${p} ${JSON.stringify(body)} -> ${r.status()} ${JSON.stringify(json).slice(0, 160)}`,
      );
      return json;
    };
    await page.goto(app.url(`/index.php/${t}/management/settings/context`));
    await idle(page);

    // one submission with 1.0 and 2.0 sharing the DOI row of `value`
    const seed = async (k, value) => {
      let sid;
      let p1;
      if (old) {
        sid = Number(
          sql(
            app,
            `insert into submissions (context_id, locale, stage_id, status) values (${cid}, 'en', 5, 1) returning submission_id`,
          )
            .split("\n")[0]
            .trim(),
        );
        p1 = Number(
          sql(
            app,
            `insert into publications (submission_id, status, version) values (${sid}, 1, 1) returning publication_id`,
          )
            .split("\n")[0]
            .trim(),
        );
        sql(
          app,
          `update submissions set current_publication_id = ${p1} where submission_id = ${sid}`,
        );
      } else {
        await app.api.createSubmission({
          tag: `${t}${k}`,
          context: t,
          submitter: `${t}aut`,
          title: `Versions ${k} ${t}`,
        });
        sid = Number(
          sql(
            app,
            `select max(submission_id) from submissions where context_id = ${cid}`,
          ).trim(),
        );
        p1 = Number(
          sql(
            app,
            `select min(publication_id) from publications where submission_id = ${sid}`,
          ).trim(),
        );
      }
      const d = await call(`setup-${k}`, "POST", "dois", { doi: value });
      // main: version_stage/major/minor; 3.5 and 3.4: one `version` number
      const staged =
        sql(
          app,
          `select count(*) from information_schema.columns where table_name = 'publications' and column_name = 'version_major'`,
        ).trim() !== "0";
      const stage = app.name === "ops" ? "AO" : "VoR";
      sql(
        app,
        staged
          ? `update publications set doi_id = ${d.id}, version_stage = coalesce(version_stage, '${stage}'), version_major = 1, version_minor = 0 where publication_id = ${p1}`
          : `update publications set doi_id = ${d.id}, version = 1 where publication_id = ${p1}`,
      );
      const cols = staged
        ? "version_stage, version_major, version_minor"
        : "version";
      const vals = staged ? "version_stage, 2, 0" : "2";
      const p2 = Number(
        sql(
          app,
          `insert into publications (submission_id, status, doi_id, ${cols})
                          select submission_id, status, doi_id, ${vals} from publications where publication_id = ${p1} returning publication_id`,
        )
          .split("\n")[0]
          .trim(),
      );
      return { sid, p1, p2, doiId: d.id, value };
    };
    const s1 = await seed("a", `10.99999/${t}-a`);
    const s2 = await seed("b", `10.99999/${t}-b`);

    await call("v-same", "PUT", `dois/${s1.doiId}`, {
      doi: s1.value,
      pubObjectType: "publication",
      pubObjectId: s1.p2,
    });
    await call("v-self", "PUT", `dois/${s1.doiId}`, { doi: s1.value });
    await call("v-changed", "PUT", `dois/${s2.doiId}`, {
      doi: `${s2.value}2`,
      pubObjectType: "publication",
      pubObjectId: s2.p2,
    });

    const rows = sql(
      app,
      `select doi_id, doi from dois where doi like '10.99999/${t}-%' order by doi_id`,
    );
    const pubs = sql(
      app,
      `select publication_id, submission_id, ${staged0() ? "version_major" : "version"}, doi_id from publications where submission_id in (${s1.sid}, ${s2.sid}) order by publication_id`,
    );
    record(`versions-${run}`, {
      app: app.name,
      line: app.line || "main",
      run,
      s1,
      s2,
      cases,
      dois: rows.split("\n"),
      publications: pubs.split("\n"),
      serverLog: log.since(from),
    });
    console.log(
      `[rows] ${app.name} ${run} dois:\n${rows}\npublications (id|submission|major|doi_id):\n${pubs}`,
    );
    console.log(
      `[verdict] ${app.name} ${run}: ${cases.map((c) => `${c.name}=${c.status}`).join(" ")}`,
    );
  } finally {
    await close();
  }
});
