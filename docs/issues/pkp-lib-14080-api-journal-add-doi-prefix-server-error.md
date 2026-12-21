# A program adding a journal through the API with a DOI prefix gets a server error, and no journal

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: none (code; no DOI settings on the journal)
- **Introduced** `pkp/pkp-lib#7782` for `pkp/pkp-lib#4056` · [8d0ae28813](https://github.com/pkp/pkp-lib/commit/8d0ae28813a3d25b0c0aee544502f58929c68996) · 2022-05-13 · Erik Hanson (ewhanson)
- **Upstream** pkp/pkp-lib#14080 (open), this report's origin; no pull request names it. Searched 2026-12-21
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14080`
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A program adds a journal through the REST API as the Site
Administrator and gives it a DOI prefix without saying whether DOIs are
enabled. It expects the journal to be created with that prefix. Instead
the server fails, and no journal is created. DOIs are on by default in
a new journal, but the check that a journal with DOIs on has a prefix
looks for that setting before the default is applied, in a journal that
does not exist yet.

A badly formatted prefix gets the same server error instead of a
message about its format; sent with "DOIs enabled", it gets that
message. Setting a prefix on an existing journal works. A program gets
round the failure with one more field in the request.

The "Create Journal" window has no DOI field, so only programs meet
this: tools that create journals together with their DOI settings.

## Impact

- **Lost**: the journal the request asked for; nothing is stored, and
  the answer is a server error that says nothing about the prefix.
- **Who**: a program that creates journals, presses or servers with the
  Site Administrator's API key and sends a DOI prefix without "DOIs
  enabled"; every such request.
- **Way round**: send `"enableDois": true` with the prefix, which is
  the value a new journal gets anyway, or leave the prefix out and set
  it afterwards, in the journal's Settings › Distribution › "DOIs" or
  through the API.

Medium: every add that sends a prefix without "DOIs enabled" fails, but
only a program sends one and one more field avoids it. It would rise if
a common provisioning tool were found sending the prefix alone.

## Steps to reproduce

Steps 1–4 are requests a program sends, with the Site Administrator's
API key.

Preconditions:

- PKP's default test dataset for `main` (OJS; OMP and OPS the same,
  with "Hosted Presses" and "Hosted Servers" for "Hosted Journals"), on
  PostgreSQL.
- `api_key_secret` set to any value in the install's `config.inc.php`
  (section `[security]`); the dataset leaves it empty, and without it no
  API key can be made.
- `admin`'s API key: as `admin`, Profile › "API Key" › "Create API
  Key", and copy the key (`$KEY` below).

Each add is the same request, with the body given in the step:

```
curl -X POST -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  https://<install>/index.php/index/api/v1/contexts --data '<body>'
```

1. The control, no DOI field:
   `{"urlPath":"lt1221enone","name":{"en":"lt1221enone journal"},"primaryLocale":"en","supportedLocales":["en"],"contactName":"Daniel Barnes","contactEmail":"dbarnes@mailinator.com"}`
2. The control, a prefix with DOIs enabled:
   `{"urlPath":"lt1221eon","name":{"en":"lt1221eon journal"},"primaryLocale":"en","supportedLocales":["en"],"contactName":"Daniel Barnes","contactEmail":"dbarnes@mailinator.com","doiPrefix":"10.1234","enableDois":true}`
3. A prefix alone:
   `{"urlPath":"lt1221eprefix","name":{"en":"lt1221eprefix journal"},"primaryLocale":"en","supportedLocales":["en"],"contactName":"Daniel Barnes","contactEmail":"dbarnes@mailinator.com","doiPrefix":"10.1234"}`
4. A badly formatted prefix alone:
   `{"urlPath":"lt1221ebad","name":{"en":"lt1221ebad journal"},"primaryLocale":"en","supportedLocales":["en"],"contactName":"Daniel Barnes","contactEmail":"dbarnes@mailinator.com","doiPrefix":"1234"}`
5. As `admin`, Administration › "Hosted Journals".

**Expected**: steps 1 and 2 answer 200. Step 3 answers 200 with
`"enableDois":true,"doiPrefix":"10.1234"`. Step 4 answers 400 with
`{"doiPrefix":["This is not formatted correctly."]}`. Step 5 lists
"lt1221enone journal", "lt1221eon journal" and "lt1221eprefix journal"
beside "Journal of Public Knowledge".

**Observed**: steps 1 and 2 answer 200. Steps 3 and 4 both answer 500
and store nothing:

```
500 {"error":"Call to a member function getData() on null"}
```

The server log reads, on PHP 8.3:

```
production.ERROR: Call to a member function getData() on null {"exception":"[object] (Error(code: 0): Call to a member function getData() on null at …/lib/pkp/classes/services/PKPContextService.php:457)
```

Step 5 lists "lt1221enone journal" and "lt1221eon journal" only.

## Cause

`PKPContextService::validate()` (pkp-lib
`classes/services/PKPContextService.php`) checks that a journal with
DOIs enabled has a prefix. When the request sends `enableDois` or
`doiPrefix`, a validator `after()` callback reads (line 457):

```php
$enableDois = $props[Context::SETTING_ENABLE_DOIS] ?? $context->getData(Context::SETTING_ENABLE_DOIS);
```

`$context` is the journal of the request's address (line 452,
`Application::get()->getRequest()->getContext()`). A journal is only
added at the site's address: at a journal's address
`PKPContextController::add()` answers 404. So on an add `$context` is
always `null`, and a request that sends `doiPrefix` without
`enableDois` reaches `null->getData()`. The schema's default for
`enableDois` (true) is applied only afterwards, in
`PKPContextService::add()` (`setDefaults()`, line 556), so the check
has nothing but the request to read.

Laravel runs `after()` callbacks even when a field rule has already
failed, so a badly formatted prefix reaches the same line. When the
request sends `enableDois`, the `??` never reaches the fallback, and the
format rule's 400 is the answer.

The block came with 8d0ae28813, "Change default DOI suffix pattern"
(`pkp/pkp-lib#7782` for `pkp/pkp-lib#4056`), a wide DOI change that
also added this prefix check to `validate()`. The check was written for
the journal's DOI settings, which are always saved at the journal's own
address.

The method's two other DOI checks avoid the fault in two ways. The
custom suffix check below it (4490934dc6, `pkp/pkp-lib#12637`) reads
the same request journal with `$context?->getData()`. The immediate
assignment check (lines 361–369, 8f74b72119, `pkp/pkp-lib#13447`,
`main` only) reads the journal being validated from `$props['id']`,
which `edit()` sets and an add does not send.

Reach:

- `POST index/api/v1/contexts` is the only caller of `validate()` that
  runs at the site's address and can send `doiPrefix`. The others
  (code):
  - `PKPContextController::edit()` refuses a request at the site's
    address (`api.contexts.403.requiresContext`, line 394).
  - `editTheme()` and `editDoiRegistrationAgencyPlugin()` refuse it the
    same way in their own methods (lines 463 and 567).
  - `PKPBackendPaymentsSettingsController::edit()` validates only
    `currency`.
  - `AdminLanguageGridHandler` validates each journal from the site's
    address, but sends only the language settings.
- An edit is not affected. Setting a prefix alone on "Journal of Public
  Knowledge" answers 200 and stores it (walked, OJS `main`). On an edit
  the fallback cannot change the answer either. The API's
  `convertStringsToSchema()` turns an empty prefix into `null`, and the
  check runs only when `enableDois` or `doiPrefix` is not `null`. So
  without `enableDois` it runs only for a non-empty prefix, which is
  never missing, whatever the journal's own setting says. An edit
  sending `{"doiPrefix":""}` alone answers 200 (walked).
- No other read of the request journal without `?->` in `validate()` or
  the apps' `ContextService::validateContext()` (code).

## Proposed fix

A proposal; the team decides. Read the request's journal with the
null-safe operator, as the suffix check in the same method does
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/fix.diff)),
which is the change the issue suggests:

```diff
-                $enableDois = $props[Context::SETTING_ENABLE_DOIS] ?? $context->getData(Context::SETTING_ENABLE_DOIS);
+                $enableDois = $props[Context::SETTING_ENABLE_DOIS] ?? $context?->getData(Context::SETTING_ENABLE_DOIS);
```

On an add without `enableDois`, `$enableDois` is then `null` and the
check adds no error; `add()` applies the default (true) and stores the
prefix, as step 2 stores it. Edits keep reading the journal's own
setting.

Tried on `main` on the three apps: with the fix in, step 3 answers 200
and stores `doiPrefix` 10.1234 with `enableDois` on, step 4 answers 400
with "This is not formatted correctly.", and step 5 lists the three new
journals. With the fix in and out alike, an add sending
`"enableDois":true` with an empty prefix answers 400 "A DOI prefix is
required", and an edit of "Journal of Public Knowledge" sending
`{"doiPrefix":""}` alone answers 200.

**Alternatives**:

- Read the journal from `$props['id']`, as the immediate assignment
  check does: `null` on an add, the edited journal on an edit. It gives
  the same answer to every request the API accepts today, because
  `edit()` takes only the journal's own address, and it ties the check
  to the journal being validated rather than to the request's address.
  A sound choice if the team prefers it, for one database read more;
  not tried.
- On an add, fall back to the schema's default instead: the only add it
  would answer differently sends an empty prefix and no `enableDois`,
  and the API has already turned that prefix into `null`, which skips
  the check. No request would reach the new code.
- Run the check on edits only: leaves an add that sends
  `"enableDois":true` with an empty prefix unchecked.

**What goes with it**:

- No stored data to repair: the failing add stores nothing.
- Backport: the same line on 3.5 and 3.4; the diff applies to 3.5 as it
  stands.
- Test: a unit test in `lib/pkp/tests` of
  `PKPContextService::validate(VALIDATE_ACTION_ADD, …)` on a request
  `PKPTestCase::mockRequest()` makes at the site's address: `doiPrefix`
  10.1234 and no `enableDois`, expecting no error; `"1234"`, expecting
  the format error. It runs on the installed test database pkp-lib's
  unit tests already use, with no further mocks: `validate()` reads the
  site through the request (line 349), and the context DAO only for a
  `urlPath` or an `id`, which the test leaves out.

Small: one character in one line, following the method's own pattern,
and a unit test.

## Evidence

- The kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/lib.js).
  It sets `api_key_secret`, makes `admin`'s API key on Profile › "API
  Key", sends steps 1–4 with curl and reads step 5 on screen; the
  argument `neighbour` sends the neighbour checks alone (the add with
  `"enableDois":true` and an empty prefix, the edit with an empty prefix
  alone). Run:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/walk.js [steps|neighbour]`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5). The fix was tried with
  `node bin/try-fix.js apply shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/fix.diff ojs omp ops`:
  the steps and `neighbour` with the fix in, then `neighbour` again
  after `revert`, each on a freshly loaded dataset.
- Walked on `main` and 3.5 on the three apps, PHP 8.3 and PostgreSQL,
  each on a freshly loaded default dataset (pkp/datasets 80d7524,
  2026-12-20); 3.5 gave the same answers. The fault does not depend on
  the database. The edit setting `{"doiPrefix":"10.5555"}` on "Journal
  of Public Knowledge" was one request on OJS `main` (200, stored), not
  in the kept script.
- Not walked: a badly formatted prefix sent with `"enableDois":true`
  (code: the `??` returns the value sent, so the format rule's 400
  stands, as the fix walk's step 4 shows for the same rule).
- Branch tips. `main`: OJS 66a863333d (pkp-lib 9ad78fb9db), OMP
  085e01ca7 and OPS 58e50592eb (pkp-lib 9c2fa5dd11). 3.5: OJS
  e674e90135, OMP 1cd9cfbb7, OPS 174984c98e; pkp-lib 9d0bd86381. 3.4:
  pkp-lib `origin/stable-3_4_0` c0bff44f51; 3.3: pkp-lib
  `origin/stable-3_3_0` 1b0700cb7f.
- Code reads. `main`: the line at 457 in all three apps' pkp-lib, with
  `$context` from line 452. 3.5: the same at 443, `$context` from line
  438, and no immediate assignment check. 3.4: the same line at 432,
  `$context` read inside the `if` at 430, and `PKPContextHandler::add()`
  (Slim) refusing a request at a journal's address (line 317), so the
  add has no journal there either. 3.3: neither
  `PKPContextService.inc.php` nor `schemas/context.json` holds a DOI
  setting; DOIs were the DOI plugin's settings then.
- Introduced: blame on line 457 gives 8d0ae28813 (Erik Hanson,
  2022-05-13), whose diff adds the whole prefix check with its
  `$context->getData()` fallback; line 452 was moved out of the `if` by
  4490934dc6 (`pkp/pkp-lib#12637`, 2026-06-16) without changing what it
  reads. The GitHub API's `commits/8d0ae28813…/pulls` names PR
  `pkp/pkp-lib#7782` (merged 2022-05-18 into `main`). 8d0ae28813 is on
  `stable-3_4_0`.
- Upstream search (2026-12-21): pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ops
  and pkp/ui-library, by the symptom's words ("doiPrefix enableDois",
  "create journal API doi prefix 500", "getData() on null") and by
  `PKPContextService validate enableDois`: only the origin issue.
- Not driven: 3.4 and 3.3 (code). MySQL and MariaDB not checked; the
  failure is in PHP before any query.
