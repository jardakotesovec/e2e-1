# Friction — what made an agent's task harder than it needed to be

What cost a screen-driving agent calls, time or retries that a better
brief, doc, kit, seed or fixture would have saved; that agent appends a row
at the end of its task. The housekeeping session folds the rows and
deletes them under MAINTENANCE "The housekeeping session".

One line per entry, appended at the end, in this shape:

`YYYY-MM-DD · U<nn>, sync or issues · <role and agent id> · <what cost you calls, time or retries> · <what would have helped>`

Facts only, the same quarantine as everywhere else (nothing
security-shaped, no credentials).

## Entries
2026-12-15 · plugin-review · plugin-review drive (pg-612) · AppearancePages `ThemeForm` is anchored on `input[name="typography"]`, so once another theme is chosen in the select the form locator finds nothing and the theme's own options timed out (one retry); the gallery's "Upgrade" reloads the page, so reading the `upgrade-plugin` response body fails and the "Successfully upgraded" notice was lost; a theme enabled for the journal is not offered as the site theme until enabled in Site Settings › Plugins and the page reloaded, and the site-level Register page renders with the site theme (two retries) · `ThemeForm` anchored on `select[name="themePluginPath"]`; harness.md "The plugin sandbox": read the upgrade notice with `readNotices`, and a theme drive that needs a site page enables the theme at site level and sets the site theme first
2026-12-15 · plugin-review · plugin-review drive (pg-472 r4) · returning the pod to a no-plugin state by SQL needs the `pluginSettings-<context>-<plugin>` cache entry forgotten, but in the pod that entry is `cache/opcache/<sha1[0:2]>/<sha1[2:4]>/<sha1(key)>` holding only `a:1:{s:7:"enabled";b:1;}`, so a grep for the plugin name missed it and the grid showed a deleted plugin as enabled (one wrong reset, two calls to find); and in legacy multilingual forms the locale popover covers the Save button, so `click()` times out (one retry) · harness.md "The plugin sandbox": give the cache path rule and a `php -r` one-liner that unlinks `sha1("pluginSettings-$ctx-$plugin")`, or a `plugin-sandbox.js forget <review> <key>`; note that legacy form saves are clicked with `evaluate(e => e.click())`
2026-12-15 · sync · regression reader rr12711a · the kit has no reader for an element's accessible name and description (`axExposure` returns roles only, `toHaveAccessibleName` needs a test `expect`), so a CDP `Accessibility.getPartialAXTree` helper was written in the probe script; and filling a scratch user's current password on Profile › Password hit the 32-character `maxlength` (users.md warns, missed), costing one extra run · a kit `axName(page, selector)` returning `{role, name, description}`; `ProfilePage` exposing a `fillPassword`-style helper that lifts `maxlength` like `LoginPage.fillPassword()`
2026-12-16 · plugin-review · plugin-review drive (pg-611) · with the pod's ALTCHA on, every sign-in needs the widget, which is `floating` so its checkbox is hidden and `click()` timed out (one retry; `document.querySelector('altcha-widget').verify()` solves it); Administration's "Delete Template Cache" is a button, not a link (one retry); the site-level plugin grid has no screen on the one-journal dataset, so enabling a theme at site level took the grid's `enable` POST by hand; and the snapshots leave `cache/` out, so a theme's compiled templates left behind after removal show only as a 500 · harness.md "The plugin sandbox": a sign-in helper in `drive-guard.js` (or a line) that solves ALTCHA with `verify()`; the site grid's `enable`/`disable` POST with `csrfToken`; and `snapshot` listing `cache/t_compile` and `cache/*.css` counts
