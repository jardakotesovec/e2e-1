# Unticking a theme in one journal makes the other journals using it lose the theme's page templates

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Affects**
  - main: none (templates are rendered another way there; no commit to backport)
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code)
- **Introduced** `pkp/pkp-lib#1863` for `pkp/pkp-lib#1862` · [5ab96da3ee](https://github.com/pkp/pkp-lib/commit/5ab96da3eeaf62841a27d6bd80be2ee9db4f0cb3) · 2016-10-03 · Nate Wright (NateWr)
- **Upstream** pkp/pkp-lib#13866 (open), this report's origin; no pull request names it. pkp/pkp-lib#14081 (open), covering the same cause through a plugin that overrides a front-end template in some journals and not others (2026-12-21)
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#13866`
- **Checked** 2026-12-08, each branch's tip (the commits in Evidence)
- **Model** claude-mythos-5-2

## Summary

On an install with several journals, a Journal Manager unticks the box
of the theme their journal uses, in its row under Settings › Website ›
"Plugins", while the theme stays chosen under "Appearance" › "Theme".
The list accepts it. After that, whenever anyone opens a public page of
that journal (its home page, say), the same page of every other
journal that has chosen the theme is built from the application's own
template instead of the theme's, from then on. Those journals still
have the theme ticked and chosen.

Nothing reports it, and the pages stay that way after the box is
ticked again. Administration › "Delete Template Cache" brings the
theme's pages back, but only until someone opens a page of the journal
whose box is unticked.

It needs a theme that replaces page templates, as Health Sciences from
the Plugin Gallery does ("Default Theme" replaces none). It also needs
the application's template files to carry later dates than the
theme's: an upgrade of the application leaves them so, until the
theme's own files are next replaced, for instance by an upgrade of the
theme.

## Impact

- **Lost**: the theme's own page templates (its header, menus and page
  layouts) on the public pages of every journal that has chosen the
  theme, for every reader, with no error and no log line. The content
  is still served, in the application's own markup under the theme's
  stylesheets.
- **Who**: every reader of the other journals. The journal that caused
  it shows its own public pages without any styling. The pkp-lib issue
  reports three journals with the theme chosen and unticked on a
  production install.
- **Way round**: first find the journal whose box is unticked: no
  screen names it, but its own public pages show without any styling.
  Tick the theme's box again there, then press Administration ›
  "Delete Template Cache" (Site Administrator). In that order the
  repair holds.

Medium: the other journals still serve all their content, in the
application's own layout, and four things must come together: several
journals, a theme that replaces templates, application files dated
later than the theme's, and one journal with that theme chosen and
unticked. A Site Administrator can repair it on screen, though no
screen names the journal to repair. It would be high if journals turn
out to reach the chosen and unticked state without anyone unticking a
box, through an upgrade for instance: the pkp-lib issue found three
journals in it and does not say how they got there.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `stable-3_5_0` (OJS; OMP and OPS go
  the same way, with "Hosted Presses" and "Create Press", "Hosted
  Servers" and "Create Server"); the journal `publicknowledge`, which
  uses "Default Theme".
- Shell access to the application's folder, for step 6.
- A theme that replaces one of the application's templates. The steps
  use a small one built on "Default Theme", as a package
  `lv8btheme-1.0.0.0.tar.gz` of one folder `lv8btheme/` on the
  computer.
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/theme-off-in-one-journal-others-lose-theme-templates/lib.js)
  builds it (`buildPackage(dir)`); by hand, `tar -czf <file> lv8btheme`
  in the folder's parent. Its four files:

  `version.xml`:

  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE version SYSTEM "../../../lib/pkp/dtd/pluginVersion.dtd">
  <version>
      <application>lv8btheme</application>
      <type>plugins.themes</type>
      <release>1.0.0.0</release>
      <date>2026-12-08</date>
      <lazy-load>1</lazy-load>
      <class>Lv8bThemePlugin</class>
  </version>
  ```

  `index.php`:

  ```php
  <?php
  require_once __DIR__ . '/Lv8bThemePlugin.php';
  return new \APP\plugins\themes\lv8btheme\Lv8bThemePlugin();
  ```

  `Lv8bThemePlugin.php`:

  ```php
  <?php
  namespace APP\plugins\themes\lv8btheme;

  use PKP\plugins\ThemePlugin;

  class Lv8bThemePlugin extends ThemePlugin
  {
      public function init()
      {
          $this->setParent('defaultthemeplugin');
      }

      public function getDisplayName()
      {
          return 'lv8b Theme';
      }

      public function getDescription()
      {
          return 'lv8b Theme: Default Theme with a skip links template of its own.';
      }
  }
  ```

  `templates/frontend/components/skipLinks.tpl`, which replaces the
  skip links at the top of every public page with one line:

  ```smarty
  {* lv8b Theme: stands in for the application's skip links *}
  <p class="lv8btheme-line">This line comes from lv8b Theme.</p>
  ```

Steps:

1. Sign in as `admin`.
2. Administration › "Hosted Journals" › "Create Journal": title "lv8b
   Second Journal", initials "LV8B", contact "lv8b Second Journal" and
   lv8bsecond@mailinator.com, country Canada, path `lv8bsecond`,
   English, "Enable this journal to appear publicly on the site"
   ticked. "Save".
3. Open `publicknowledge`'s Settings › Website
   (`/index.php/publicknowledge/management/settings/website`) and its
   "Plugins" tab. Press "Upload A New Plugin", press "Upload File",
   choose `lv8btheme-1.0.0.0.tar.gz` and press "Save". The notice reads
   "Successfully installed version 1.0.0.0".
4. Tick the "lv8b Theme" row's box. Reload the page, so that the
   "Theme" list offers the theme. Open the "Appearance" tab and its
   "Theme" tab, choose "lv8b Theme" under "Theme" and press "Save".
5. Do the same in the second journal
   (`/index.php/lv8bsecond/management/settings/website`): tick "lv8b
   Theme" under "Plugins", reload the page, then choose it under
   "Appearance" › "Theme" and press "Save".
6. In the application's folder on the server, give the theme's
   template an older date than the application's own templates. An
   upgrade of the application leaves an installed theme that way; no
   screen does it:
   `touch -d 2020-01-01 plugins/themes/lv8btheme/templates/frontend/components/skipLinks.tpl`
7. In a private browser window, open both home pages
   (`/index.php/publicknowledge` and `/index.php/lv8bsecond`). Each
   begins with "This line comes from lv8b Theme.".
8. Back in the second journal's Settings › Website › "Plugins", untick
   the "lv8b Theme" row's box and press "OK" in the "Disable" window.
   The notice reads "The plugin "lv8b Theme" has been disabled.".
9. In a new private window, open the second journal's home page and
   its "About" page (`/index.php/lv8bsecond/about`).
10. In the same window, open `publicknowledge`'s home page, its
    "About" page (`/index.php/publicknowledge/about`) and the home page
    once more.
11. In the second journal's "Plugins", tick "lv8b Theme" again. In a
    new private window, open both home pages.
12. Open Administration, press "Delete Template Cache" and accept the
    question. In a new private window, open both home pages.

**Expected**: in step 10 `publicknowledge`, where the theme is ticked
and chosen, still begins its home page and "About" with "This line
comes from lv8b Theme.". In step 11 both journals do.

**Observed**: in step 9 the second journal's pages come without
styling and begin with the application's own skip links, as its box is
unticked. In step 10 `publicknowledge`'s pages begin with the
application's skip links too, on every load, styled as before. Its home
page begins:

```
Skip to main content
Skip to main navigation menu
Skip to the current issue
Skip to site footer
```

Its "About" page begins with the same lines without the third, which
the application prints on a home page only. In step 11 neither
journal's home page shows the theme's line, though the theme is ticked
and chosen in both. After step 12 both begin with "This line comes from
lv8b Theme." again.

A page that was never opened on the second journal keeps the theme's
template: after step 10 the article "The Signalling Theory Dividends"
(`/index.php/publicknowledge/article/view/1`) still begins with the
theme's line.

## Cause

On 3.5 Smarty renders a page from templates it knows by name
(`app:frontend/components/skipLinks.tpl`).
`PKPTemplateResource::_getFilename()`
(`lib/pkp/classes/template/PKPTemplateResource.php`, line 80) turns the
name into a file on each request: the application's `templates/`, then
`lib/pkp/templates/`, then the `TemplateResource::getFilename` hook,
through which a theme puts its own file in place
(`Plugin::_overridePluginTemplates()`).

Only a theme that is both ticked and chosen in the journal adds that
hook. `PKPTemplateManager::getManager()` (`PKPTemplateManager.php`,
line 1566) loads the ticked themes alone
(`PluginRegistry::loadCategory('themes', true)`), so a theme whose box
is unticked is never loaded. `ThemePlugin::register()`
(`ThemePlugin.php`, line 95) then adds the hook only when the loaded
theme is the chosen one (`isActive()`). So in a journal whose chosen
theme is unticked, the name resolves to the application's file.

Smarty stores a compiled copy under a name made of two parts, and
neither says which file the name resolved to:

- the compile ID, from `PKPTemplateManager::getCompileId()` (line
  1312): a hash of the page's top template and the journal's stored
  `themePluginPath` (line 1317), added whether or not that theme is
  loaded;
- the source ID, from Smarty's `Smarty_Resource_Custom::populate()`,
  which `PKPTemplateResource` inherits: a hash of the template's name.

The top template is the one a page hands to `display()` or `fetch()`:
the home page's, the "About" page's. So all journals that store the
same `themePluginPath` share, for each top template, one compiled copy
of every template that page uses, whichever file the name resolves to
for each of them. In the walk, steps 7 and 9 wrote the same file in
`cache/t_compile/`,
`2cf05182…^3ad7d50a…_0.app.frontendcomponentsskipLinks.tpl.php`, first
from the theme's template and then from the application's.

Smarty compiles a template anew in two cases only: the file the name
resolves to now is newer than the compiled copy itself
(`Smarty_Template_Compiled::process()`,
`$source->getTimeStamp() > $this->getTimeStamp()`), or it is newer than
the file the copy was compiled from
(`Smarty_Internal_Template::_decodeProperties()`,
`$mtime > $_file_to_check[1]`). With the application's file the newer
of the two, a visit to the journal whose box is unticked replaces the
copy by the second test. The journals with the theme ticked can never
replace it back: their file is older than both.

Two things end that state. One is ticking the box again and then
deleting the compiled templates: `PluginGridHandler::enable()` and
`disable()` delete nothing, while Administration › "Delete Template
Cache" and a theme's "Save" (`PKPContextController::editTheme()`) do.
The other is a replacement of the theme's files by newer ones, an
upgrade of the theme for instance (code, not walked): the first test
then lets a journal with the theme ticked write the copy back, and the
install stands in the reverse case under Reach.

The compile ID first held the journal's ID
([81ab6febda](https://github.com/pkp/pkp-lib/commit/81ab6febda83d305c2bceb224a4f9fe99f4e5ba0),
2016-10-02), so that two journals on different themes stopped
overwriting each other's compiled templates. The next day the same pull
request changed it to the theme's path, which made journals on one
theme share their copies.

`main` no longer has the fault: since
[22bf241250](https://github.com/pkp/pkp-lib/commit/22bf24125010c7ccd2f0d60909142a880b7037ad)
and
[f9b442c7cf](https://github.com/pkp/pkp-lib/commit/f9b442c7cf6bcfa8ab39c637cd706aff31f90336)
(2026-01-21) `SmartyTemplatingEngine::get()` and `SmartyTemplate` hand
Smarty every template as `file:` with its resolved path, and Smarty's
file resource names the compiled copy after that path. Those commits
rebuild the rendering on Laravel's views and are not a fix to backport.

Reach:

- Every public page of the journals that have chosen the theme, one
  top template at a time. Walked: `publicknowledge`'s home page and
  "About" changed once each had been opened on the second journal; its
  article page, a page never opened on the second journal, kept the
  theme's template.
- OMP and OPS, through the same shared classes (walked).
- The reverse case, when the theme's files are the newer ones (a theme
  installed or upgraded after the application's files were last
  replaced). The journals with the theme ticked keep its templates, and
  the journal whose box is unticked is served the copy compiled from
  the theme's template. Walked on 3.5, the three apps, without step 6:
  the second journal's home page, without styling, began with the
  theme's line.
- The reverse case with a server error. Where the theme's template
  includes a file only the theme has, the journal whose box is unticked
  cannot load that file, and the page fails for every visitor. Walked
  on OJS 3.5 with a variant of the theme whose skip links template
  includes one (`frontend/components/lv8bOnly.tpl`), without step 6:
  after step 8 the second journal's home page answered 500 with an
  empty page, and the server log (PHP 8.3) read:

  ```
  PHP Fatal error:  Uncaught  --> Smarty: Unable to load template 'app:frontend/components/lv8bOnly.tpl' in 'app:frontend/components/skipLinks.tpl' <--
  ```

  Its "About" page, which nobody had opened before step 8, answered
  200 with the application's skip links, and `publicknowledge` kept the
  theme's lines.
- Any plugin that hooks `TemplateResource::getFilename` in one journal
  and not in another on the same theme (code; among the bundled
  plugins only themes do).
- A plugin's own templates that a theme replaces: their resources are
  `PKPTemplateResource` too (`Plugin::_registerTemplateResource()`,
  code).

## Proposed fix

A proposal: let `PKPTemplateResource` tell Smarty which file a
template's name resolved to, so that each file gets a compiled copy of
its own
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/theme-off-in-one-journal-others-lose-theme-templates/fix.diff),
which holds this method alone):

```diff
--- a/lib/pkp/classes/template/PKPTemplateResource.php
+++ b/lib/pkp/classes/template/PKPTemplateResource.php
@@ -38,6 +38,20 @@
     }
 
     /**
+     * @copydoc Smarty_Resource_Custom::populate()
+     *
+     * Identify the template by the file its name resolves to in this
+     * request, as Smarty's own file resource does. A plugin's override
+     * (TemplateResource::getFilename) makes one name resolve to different
+     * files, and each of them needs a compiled copy of its own.
+     */
+    public function populate(\Smarty_Template_Source $source, ?\Smarty_Internal_Template $_template = null)
+    {
+        parent::populate($source, $_template);
+        $source->uid = sha1($source->type . ':' . $source->name . ':' . $this->_getFilename($source->name));
+    }
+
+    /**
      * Resource function to get a template.
      *
      * @param string $name Template name
```

The class that resolves a name to a file is the one that knows which
file a compiled copy belongs to, and every template resource of the
application is this class (`app` and `core` in
`PKPTemplateManager::__construct()`, each plugin's in
`Plugin::_registerTemplateResource()`), so one method covers them all.
It follows Smarty's own file resource, which builds the source ID from
the file's path (`Smarty_Internal_Resource_File::populate()`), and it
gives 3.5 what `main` has. `getCompileId()` stays as it is, so
journals on different themes keep separate copies, as
`pkp/pkp-lib#1862` wanted.

Tried on `stable-3_5_0`, the only walked version with the fault, in
three walks:

- The steps, on OJS, OMP and OPS. With the fix in they show the
  Expected: `publicknowledge` keeps the theme's line in steps 10 and
  11, and `cache/t_compile/` holds two copies of the template under one
  compile ID, one per file.
- A walk of ordinary theme changes, to see that the fix leaves them
  alone, on OJS, OMP and OPS with the fix in and out. It takes steps 1
  to 5 and skips step 6, so the theme's files are the newer ones.
  "Default Theme" is saved in `publicknowledge`: its line goes at once
  and the second journal keeps it. "lv8b Theme" is saved again: the
  line is back. Then the theme's box is unticked in the second journal
  and both home pages are opened. Up to the untick the walk came out
  the same with the fix in and out, and after it `publicknowledge` kept
  the line both ways. The second journal, its box unticked, showed the
  application's skip links with the fix in and the theme's line with
  the fix out, which is the reverse case under Reach.
- The reverse case with a server error, on OJS. With the fix in, the
  second journal's home page answered 200 with the application's skip
  links where it had answered 500, and the server logged nothing.

**Alternatives**

- Add the theme's path to the compile ID only when that theme is
  loaded and is the chosen one, as the pkp-lib issue suggests (not
  tried). It is as small, and it separates the copies of a journal
  whose box is unticked, the last Reach item included. The compiled
  copy's name still would not follow the file: another plugin that
  hooks `TemplateResource::getFilename` in one journal and not in
  another would still share a copy (the Reach item before the last,
  which no bundled plugin meets).
- Delete the compiled templates when a theme's box is ticked or
  unticked. The next visit to the journal whose box is unticked writes
  the shared copy again.
- Refuse to untick a theme that a journal has chosen. That closes the
  screen's way into the state, not the state on installs that already
  have it.
- Backport `main`'s rendering through file paths. Too large a change
  for a stable branch.

**What goes with it**

- No data repair, and no cache deletion on an install already hit: the
  compiled copies get new names, so the old ones are never read again
  (code). They stay in `cache/t_compile/` until the next "Delete
  Template Cache".
- One more `_getFilename()` call per template load (two `file_exists()`
  checks and the hook).
- A backport: the diff applies to 3.4's `PKPTemplateResource.php` as
  written (`patch --dry-run`, not walked); 3.3's is
  `PKPTemplateResource.inc.php`, with no namespace, and needs the
  method written in that file's style.
- A test, still to be written: a PHPUnit case that resolves one
  template name to two files through `TemplateResource::getFilename`
  and expects two source IDs.

Small: one method in one class, following Smarty's own file resource,
and a unit test.

## Evidence

- The kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/theme-off-in-one-journal-others-lose-theme-templates/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/theme-off-in-one-journal-others-lose-theme-templates/lib.js).
  It takes the twelve steps (step 6 as `fs.utimesSync` on the uploaded
  theme's template; the reload of steps 4 and 5 as a fresh load of the
  settings page) and reads each public page signed out, in a new
  browser. One app a call, on a freshly loaded dataset:
  `PKP_E2E_LINE=stable-3_5_0 bin/app-lock.sh exclusive ojs -- env PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/theme-off-in-one-journal-others-lose-theme-templates/walk.js`
  (without `PKP_E2E_LINE` for `main`). A last argument picks another
  walk: `neighbour` for the walk of ordinary theme changes, `reverse`
  for the reverse case with a server error, whose theme variant
  `buildPackage(dir, {ownInclude: true})` builds. Each walk uploads the
  theme into the checkout's `plugins/themes/lv8btheme` and removes the
  folder at its end.
- Walked 2026-12-08 on PHP 8.3 and PostgreSQL, on the default datasets
  (pkp/datasets 4442b7e2, 2026-12-08), OJS, OMP and OPS on each line.
  MySQL not checked; the fault does not touch the database.
  - `stable-3_5_0`: OJS de74352074, OMP 9728fe15e, OPS d32fe2c0b1,
    lib/pkp ce61febf00. Observed as written on all three; on OMP and
    OPS the home page's skip links are three lines.
  - `main`: OJS 67511606bb (lib/pkp fdc4d352a9), OMP adc1dc6a7 and OPS
    27c52bbb45 (lib/pkp 35856bd380). The same steps showed the Expected
    throughout: `publicknowledge` kept the theme's line in steps 10 and
    11, and `cache/t_compile/` held one copy per file
    (`…_0.file.skipLinks.tpl.php`).
- The one step off screen: on the test installs an uploaded theme's
  files carry the upload's time (`PluginHelper::installPlugin()` copies
  them), newer than the checkout's templates; an install whose
  application files were replaced after the theme was installed has
  them the other way round.
- The steps sign in as `admin`, a Journal Manager of `publicknowledge`
  in the dataset, who also becomes a manager of the journal created in
  step 2 (`PKPContextService::add()`). Spec U62
  [A8](https://github.com/pkp/e2e/blob/main/docs/specs/U62-plugins-management.md#a8)
  records the same untick by the manager `rvaca`, and an earlier sight
  of the reverse case's server error on OJS 3.5 with another theme.
- The fix trial ran on `stable-3_5_0`, not on `main`, which has no
  such code to patch: `node bin/try-fix.js apply <fix.diff> <app>` with
  `PKP_E2E_LINE=stable-3_5_0` in front, the walk, then `revert`, one
  app at a time.
- Code reads:
  - 3.5 (`checkouts/stable-3_5_0/ojs`): `PKPTemplateManager.php`
    (`getCompileId()`, `fetch()`, `display()`, `clearTemplateCache()`,
    `getManager()`), `PKPTemplateResource.php`, `ThemePlugin.php`
    (`register()`, `isActive()`), `Plugin.php`
    (`_overridePluginTemplates()`, `_registerTemplateResource()`),
    `PluginGridHandler.php` (`enable()`, `disable()`),
    `PKPThemeForm.php` (the "Theme" list holds the ticked themes, read
    when the page loads), and Smarty 4.5.5
    (`smarty_resource_custom.php`, `smarty_template_compiled.php`,
    `smarty_internal_template.php`,
    `smarty_internal_compile_include.php`,
    `smarty_internal_resource_file.php`).
  - main (`checkouts/ojs`): `SmartyTemplatingEngine.php`,
    `SmartyTemplate.php`, `PKPTemplateManager::fetch()`.
  - 3.4 (lib/pkp c0bff44f51) and 3.3 (lib/pkp 1b0700cb7f), by
    `git show`: `getCompileId()`, `PKPTemplateResource::_getFilename()`
    and `ThemePlugin::register()` read as on 3.5, and `composer.lock`
    names Smarty 4.3.1, whose `Smarty_Resource_Custom::populate()` and
    freshness check are the same lines. Not walked.
- Introduced: `git blame` on line 1317 leads through a formatting
  commit and a `getSetting()` rename to 5ab96da3ee, the second commit
  of `pkp/pkp-lib#1863` (merged 2016-10-14).
- Upstream searched 2026-12-08 on pkp/pkp-lib, pkp/ojs, pkp/ui-library
  and pkp/healthSciences (fifteen queries: the symptom's words,
  `getCompileId`, `PKPTemplateResource`, `t_compile`): only the origin
  issue.
- Health Sciences replacing templates was read in its repository
  (`templates/frontend/components/` and `templates/frontend/pages/` on
  its `stable-3_5_0` branch). The theme itself was not installed: the
  test installs do not reach the Plugin Gallery.
- Unverified: the production account in the pkp-lib issue (three
  journals with the theme chosen and unticked) and how those journals
  got there; the walk reaches the state by unticking the box. Read in
  the code and not walked: that newer theme files end the state, and
  that a fixed install needs no cache deletion.
