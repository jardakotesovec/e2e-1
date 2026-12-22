# Sending the REST API a value that is not a colour silently resets the Default theme's header colour

- **Severity** low
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code)
- **Introduced** `pkp/pkp-lib#11974`, no PR · [49f89a4609](https://github.com/pkp/ojs/commit/49f89a4609afbca51cbaf9fa9261ef42b1e92218) (OJS; the same change in OMP and OPS) · 2025-10-24 · Alec Smecher (asmecher); it brought the silent reset and the server error, and went into 3.5, 3.4 and 3.3 too. No value was refused before it either
- **Upstream** pkp/pkp-lib#14089 (open), this report's origin; no pull request names it. Searched 2026-12-22
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14089`; spec U10 [A28](https://github.com/pkp/e2e/blob/main/docs/specs/U10-appearance-and-theming.md#a28), [A29](https://github.com/pkp/e2e/blob/main/docs/specs/U10-appearance-and-theming.md#a29)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

A program saves the theme of a journal on the Default theme through the
REST API, and sends a header colour that is not a colour code, such as
"red". It expects an error naming the colour, and the journal to keep
the colour it had. Instead the API answers that the save worked, and the
header goes back to the theme's default colour.

Other values that are not colours fail differently. A code with too few
digits ("#12") is saved, and the header of every public page loses its
background, so the journal's name and menu are white on white. A colour
sent as a list gets a server error, and nothing is saved.

The "Colour" box on the "Theme" tab never sends such values, so only a
program with a mistake in its request meets this. Choosing a colour on
that tab repairs the header.

## Impact

- **Lost**: the colour the journal had chosen; with "#12", also a
  readable header on every public page. The program is told the save
  worked, and can notice only by comparing the colour in the answer with
  the one it sent.
- **Who**: a program that sets the theme with a manager's API key.
- **Way round**: send the colour as "#" and six digits, or choose it
  again under Settings › Website › "Appearance" › "Theme". Either
  repairs both the reset and the white header.

Low: even the white header on every public page needs a mistaken request
from a program, and one save with a real colour ends it. It would rise
if a tool in common use were found sending such values.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` (OJS; OMP and OPS the same).
- `api_key_secret` set to any value in the install's `config.inc.php`
  (section `[security]`); the dataset leaves it empty, and without it no
  API key can be made.
- `rvaca`'s API key: as `rvaca`, Profile › "API Key" › "Create API Key",
  and copy the key (`$KEY` below).

Each request below is this one, with the body given in the step:

```
curl -X PUT -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  https://<install>/index.php/publicknowledge/api/v1/contexts/1/theme --data '<body>'
```

A colour name:

1. As `rvaca`, Settings › Website › "Appearance" › "Theme": type
   "#2A6F97" in the code box under "Colour", press Enter, then "Save".
   "Saved" shows.
2. Send `{"themePluginPath":"default","baseColour":"red"}`.
3. Open the journal's home page signed out, in a private window.

Too few digits:

4. Repeat step 1.
5. Send `{"themePluginPath":"default","baseColour":"#12"}`.
6. Open the home page in a new private window.

A list:

7. Repeat step 1.
8. Send `{"themePluginPath":"default","baseColour":["#2A6F97"]}`.

**Expected**: steps 2, 5 and 8 answer 400 with an error for
`baseColour`, and the header in steps 3 and 6 is "#2A6F97".

**Observed**: step 2 answers 200 with `"baseColour":null`. In step 3 the
header is "#1E6292", the theme's default, and the "Theme" tab shows
"#1E6292" too.

Step 5 answers 200 with `"baseColour":"#12"`. In step 6 the header has
no background, and the journal's name and the menu are white on the
white page.

Step 8 answers 500 and stores nothing:

```
500 {"error":"preg_match(): Argument #2 ($subject) must be of type string, array given"}
```

The server log reads, on PHP 8.3:

```
production.ERROR: preg_match(): Argument #2 ($subject) must be of type string, array given {"exception":"[object] (TypeError(code: 0): preg_match(): Argument #2 ($subject) must be of type string, array given at …/plugins/themes/default/DefaultThemePlugin.php:246)
```

## Cause

Nothing checks a theme's colour while the request can still be refused.
`PKPContextController::editTheme()` (pkp-lib) asks the theme first: it
calls `validateOptions()` (line 521) and answers 400 with whatever
errors come back. `ThemePlugin::validateOptions()` returns an empty
list, "Overwrite this function to perform any validation", and the
Default theme does not override it. So every value reaches
`saveOption()`, which can no longer refuse the request.

`DefaultThemePlugin::saveOption()` (each app's own, line 246 on OJS and
OMP, 235 on OPS) then does this:

```php
if ($name == 'baseColour' && !preg_match('/^#[0-9a-fA-F]{1,6}$/', $value)) $value = null; // pkp/pkp-lib#11974
```

- "red" does not match, so `null` is written over the stored colour.
- "#12" matches, because the pattern takes one to six digits, but no
  browser reads it as a colour.
- A list makes `preg_match()` itself throw.

The line came with `pkp/pkp-lib#11974`, which asked for server-side
validation of this setting. The same commit put the same pattern in
`DefaultThemePlugin::init()` (line 170 on OJS and OMP, 159 on OPS),
which draws a stored value that does not match as "#1E6292". Neither
place can answer the request with an error.

Before that commit the value was stored and used as sent, so "red" gave
a red header and "#12" was accepted as it is now (code). The commit
meant to stop values such as "red"; what is missing is the refusal, and
there never was one, so this is a defect and not a regression.

Reach:

- The site's own theme: `PKPSiteController::editTheme()` makes the same
  calls. `PUT index/api/v1/site/theme` with "red" answers 200 and resets
  the site's colour (walked).
- PKP's themes in their own repositories (code, their `main`
  branches). Classic, Health Sciences, Pragma and Default Manuscript
  replace a value that is not a colour with `null` in `saveOption()`
  the same way.
  Immersion saves it and ignores it when it draws the page. None has a
  `validateOptions()`.
- The "Theme" tab is not affected: its box sends the last valid colour
  when the typed text is not one.

## Proposed fix

A proposal; the team decides. Check colours in the shared
`ThemePlugin::validateOptions()`, for every option that is a colour
field
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/invalid-theme-colour-api-resets-colour/fix.diff),
with a unit test):

```diff
     public function validateOptions($options, $themePluginPath, $contextId, $request)
     {
-        return [];
+        $errors = [];
+        foreach ($this->getOptionsConfig() as $name => $option) {
+            $value = $options[$name] ?? '';
+            // An empty value puts the option's default back
+            if (!$option instanceof FieldColor || $value === '') {
+                continue;
+            }
+            if (!is_string($value) || !preg_match('/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/D', $value)) {
+                $errors[$name] = [__('validator.regex')];
+            }
+        }
+        return $errors;
     }
```

Both controllers already turn these errors into the 400. The pattern,
three or six digits, is the one in `getSixDigitColour()`, a private
method that Classic, Health Sciences, Pragma, Default Manuscript and
Immersion each have in their own repository; pkp-lib and the Default
theme have no such method. `getOptionsConfig()` includes the parent
theme's options, so child themes are covered. The message is the
existing "This is not formatted correctly." The checks in `saveOption()`
stay, for code that calls it directly.

Tried on `main` on the three apps. With the fix in, steps 2, 5 and 8 and
the site's "red" answer 400 with
`{"baseColour":["This is not formatted correctly."]}`, and the header
stays "#2A6F97". Each of these requests is answered 200 both with and
without the fix: a colour chosen in the "Colour" box, "#2A6F97", "#fff",
an empty colour, `null`, a body that leaves the colour out, and the
API's own `GET` answer sent back.

**"#fff" is still accepted, and still unreadable.** The Default theme
leaves white text on that white header, before and after this fix (spec
U10
[A27](https://github.com/pkp/e2e/blob/main/docs/specs/U10-appearance-and-theming.md#a27)).
That has another cause: `ThemePlugin::getColourBrightness()` reads two
digits per channel and takes "#fff" for a dark colour. Its own fix is to
expand the short form there, as `getSixDigitColour()` does. "#fff" is a
valid colour, so this check lets it through.

**Alternatives**:

- A `validateOptions()` in each theme, as the issue suggests: the same
  check in three app repos and every theme's repo, and a theme that
  forgets it stays open. A theme can still add its own checks on top of
  the shared one.
- Requiring six digits in the shared check: it would also stop a new
  "#fff". But Immersion's two colour options have "#000" as their
  default, which its "Theme" tab sends back on an ordinary "Save", so
  those saves would be refused (code).
- Refusing in `saveOption()`: it returns nothing the controller reads,
  and by then the options before it are already saved.

**What goes with it**:

- A journal that already stores "#12": the "Theme" tab sends the code
  back on every "Save". With the fix every "Save" there is refused, even
  one that changes only the typography, with the message under "Colour",
  until the manager chooses a colour (walked with "#12" and nothing
  changed). No migration is needed.
- The public header of such a journal stays blank until then. Tightening
  the pattern in `DefaultThemePlugin::init()` to three or six digits
  would show the default colour at once. Recommended as a follow-up
  rather than part of this fix: it is a line in each of the three app
  repositories, and helps only journals that already hold such a code.
  Not tried.
- A theme from outside PKP whose colour option holds another format
  (`rgba()`, a colour name as its default) would have its saves refused
  until it overrides `validateOptions()`. The default colours of the
  themes named above all pass.
- A request that changes the theme as well: `editTheme()` saves the new
  theme before it calls `validateOptions()`, so such a request gets the
  400 for its colour, but the journal is on the new theme (walked, OJS
  `main`). Recommended as a change of its own: today the theme switches
  too, and sending the request again with a real colour completes it.
  Moving the save below the check is not enough. The new theme's options
  are loaded by `init()`, which runs only once that save has set
  `$newContext` (`$newSite` for the site), and without them the check
  finds no colour to refuse. `init()` would have to run on the changed
  theme path instead, in both controllers.
- Not covered: options that are a choice from a list, such as
  "Typography" or Bootstrap 3's style. An unknown choice is not refused
  either (code).
- Backport: on 3.5 only the diff's `use` line needs placing by hand. The
  diff was not checked against 3.4 and 3.3.
- Test: `ThemePluginTest`, in the diff.

Small: one method in pkp-lib, with an existing message and a unit test.

## Evidence

- The kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/invalid-theme-colour-api-resets-colour/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/invalid-theme-colour-api-resets-colour/lib.js).
  Run:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/invalid-theme-colour-api-resets-colour/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5). It takes the steps,
  then sends the site's theme "#2A6F97" and "red" with `admin`'s key.
  Its other modes, given as an argument: `store` saves "#12",
  `neighbour` then reads what the fix must leave alone, and `switch`
  (OJS `main`) changes the theme and the colour in one request.
- The fix was tried with
  `node bin/try-fix.js apply shared/playwright/checks/issues/invalid-theme-colour-api-resets-colour/fix.diff ojs omp ops`:
  the steps with it in, `neighbour` and `switch` with it in and out. The
  unit test ran in the OMP checkout, 11 tests passing with the fix; on
  today's code the six cases that expect a refusal fail.
- The white header of a stored "#fff" was not read again here: it is
  U10 A27's own walk (`main`, three apps), and
  `getColourBrightness()` gives it 125.8, under `isColourDark()`'s limit
  of 130.
- Walked on `main` and 3.5 on the three apps, PHP 8.3 and PostgreSQL,
  each on a freshly loaded default dataset (pkp/datasets 68c0a808,
  2026-12-21), with the same answers and header colours throughout. The
  check is in PHP, before any query; MySQL not checked.
- Branch tips. `main`: OJS dee1cf2291 (pkp-lib 5e06408cbf), OMP
  23029face and OPS 17927c3c95 (pkp-lib 9c2fa5dd11). 3.5: OJS
  779e32b9e9, OMP e2fe5daae, OPS 64e0b29a16; pkp-lib 9d0bd86381. 3.4:
  OJS 1f58386677, OMP f6cea876e, OPS b3c5d13f50; pkp-lib c0bff44f51.
  3.3: OJS a75ac8122d, OMP b987e7ef1, OPS 0d8ac417dd; pkp-lib
  1b0700cb7f.
- Code reads of 3.4 and 3.3: `saveOption()` in each app's
  `DefaultThemePlugin` has the same line; `validateOptions()` in
  pkp-lib's `ThemePlugin` returns an empty list and no app overrides it;
  `PKPContextHandler::editTheme()` calls it before saving, as the
  controller does on `main`. On 3.3 under PHP 7 a list would give a PHP
  warning rather than the exception (not run).
- The themes in their own repositories were read on GitHub (`main` and
  `stable-3_5_0` of pkp/classic, pkp/healthSciences, pkp/pragma,
  pkp/immersion, pkp/defaultManuscript, pkp/bootstrap3), not run.
- Introduced: blame on the line gives 49f89a4609 (OJS), f17efaffc4 (OMP)
  and 1e872aa50b (OPS), all 2025-10-24; the GitHub API names no pull
  request for them. The backports are 3e28153bab, 40abde6ae and
  94c73b5eb1 on 3.5, 54b35d6556, f62c11dd1 and 80aef576dd on 3.4, and
  b41a2cf2c5, 34addc1aa and b803d82a9d on 3.3. What the value did
  before them was read in the parent of 49f89a4609, not run. The empty
  `validateOptions()` dates from `pkp/pkp-lib#3594` (5f3be929e6, 2018).
- Upstream search (2026-12-22): pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ops
  and pkp/ui-library, by the symptom's words ("theme colour invalid
  API", "header colour default reset theme") and by `validateOptions`,
  `saveOption`, `baseColour` and `FieldColor`: only the origin issue.
