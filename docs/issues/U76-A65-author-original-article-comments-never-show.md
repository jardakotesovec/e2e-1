# With public comments on, an "Author's Original" article shows no comments, and under Eidos no abstract or tabs

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** script
- **Affects**
  - main: OJS
  - 3.5: none (no public comments, no Eidos theme)
  - 3.4: none (code; no public comments)
  - 3.3: none (code; no public comments)
- **Introduced** `pkp/ojs#5088` for `pkp/pkp-lib#11327` · [a242be95e6](https://github.com/pkp/ojs/commit/a242be95e63a41df938e5df7ff98bf4c86ee5db0) · 2025-09-16 · Jarda Kotěšovec (jardakotesovec); Eidos's copy `pkp/ojs#5784` for `pkp/pkp-lib#13242` · [7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295) · 2026-12-01 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-14)
- **Tracked in** spec U76 [A65](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a65)
- **Checked** 2026-12-14, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

With public comments on, a reader opening an article published with
the stage "Author's Original" (shown as "Author's Original 1.0") gets a
page whose script fails as it loads. The apostrophe in the stage's name
is what sets it off; the other two stages, "Version of Record" and
"Published Manuscript Under Review", hold none.

Under the Eidos theme the whole tab area stays empty: no "Article" tab
with the abstract, and no "Comments", "Metrics" or "Metadata". The
title, authors, version, dates and the sidebar buttons still show.
Under the Default Theme the abstract shows, but the comments section
stays empty, so nobody can read or leave a comment there.

"Author's Original" is a stage the editor picks when publishing a
version; an article published without picking one is a "Version of
Record". Eidos is new on `main`, in no release, and off until a journal
chooses it.

## Impact

- **Lost.** Nothing stored: the comments are hidden, not deleted, and
  show again once the page is fixed. Readers cannot see the comments or
  add one and, under Eidos, cannot see the abstract, metrics or
  metadata on the page. The galley files stay downloadable.
- **Who.** Every visitor, signed in or not, on every article a journal
  publishes as "Author's Original", once the journal has turned public
  comments on.
- **Way round.** None for the reader. The journal can turn public
  comments off, or publish the version as another stage.

Medium: a reader page loses its content only for one stage the editor
chooses, and only with comments on. It would be high if every article
were hit: no translation on `main` gives a stage name or the version
format ("{$stage} {$majorNumbering}.{$minorNumbering}") an apostrophe
today, but one that did would break every article published at that
stage in that language.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (`publicknowledge`, "Journal
  of Public Knowledge"). Public comments are off in it, and submission
  5, "Genetic transformation of forest trees", waits in Production.

Steps:

1. Sign in as `dbarnes` (Journal editor).
2. Settings › Website › "Content" › "Comments": tick "Enable Public
   Comments" and press "Save".
3. Open submission 5, "Genetic transformation of forest trees", go to
   "Title & Abstract" under "Publication" and press "Publish".
4. In "Review Publishing Details" choose "Author's Original (AO)" in
   "Publication Stage" and "Don't Assign To An Issue", press "Confirm",
   then "Publish" in the question ("The publication version is
   "Author's Original 1.0"").
5. Settings › Website › "Plugins": under "Theme Plugins" tick "Eidos".
6. Settings › Website › "Appearance" › "Theme": choose "Eidos" in
   "Theme" and press "Save".
7. Sign out and open the article's page,
   `/index.php/publicknowledge/en/article/view/5`.

**Expected:** under the title and authors, the tabs "Article",
"Comments", "Metrics" and "Metadata", the first holding the abstract;
"Comments" holding "There are no comments on this publication yet." and
"Sign in to leave a comment", as article 17 shows on the same install.

**Observed:** no tabs and no abstract: the page shows the title, "Diaga
Diouf", "View author roles and details", "Share", "Version" "Author's
Original 1.0", "Posted" and "Date submitted", and an empty space where
the tabs belong. The browser reports an uncaught page error as the
page loads:

```
Invalid or unexpected token
```

The page as the server sends it holds all four tabs and the abstract,
and this element, whose single-quoted attribute ends at the apostrophe
of "Author's":

```
<pkp-comments-section v-bind='{"submissionId":5,"publications":[{"id":6,"version":"Author's Original 1.0","url":…}],…}'>
```

Under the Default Theme (the same page opened after step 4, still
signed in as `dbarnes`) the abstract shows, but the "Comments on this
publication" section is empty, its heading included, with the same page
error.

Control: article 17, "Antimicrobial, heavy metal resistance and plasmid
profile of coliforms isolated from nosocomial infections in a hospital
in Isfahan, Iran" ("Version of Record 1.0"), shows "Article",
"Comments", "Metrics" and "Metadata" under Eidos, with no error.

## Cause

Both themes hand the comments component its data as JSON in a
single-quoted HTML attribute, encoded without escaping the apostrophe:

- Default Theme, `templates/frontend/objects/article_details.tpl`
  line 299:
  `<pkp-comments v-bind='{$userCommentsInitConfig|json_encode}'>`.
  The Smarty modifier `json_encode` is PHP's `json_encode()` with no
  flags (`PKPTemplateManager`).
- Eidos, `plugins/themes/eidos/templates/components/article/tab-comments.blade`
  lines 4 and 8: `$json = json_encode($userCommentsInitConfig);` then
  `<pkp-comments-section v-bind='{!! $json !!}'>`.

PHP's `json_encode()` leaves `'` as it is unless `JSON_HEX_APOS` is
given. `PKP\components\UserCommentComponent::__construct()` lists every
published version of the article under `publications`, each with the
key `version` taken from the publication's `versionString`.
`publication\DAO::fromRow()` sets that from
`Repo::publication()->getVersionString()`, which formats
`publication.versionStage.display` ("{$stage} {$majorNumbering}.{$minorNumbering}")
with the stage's name from `VersionStage::label()`. Since
`pkp/pkp-lib#13478` (2026-10-08) renamed "Author Original" to
"Author's Original" (`publication.versionStage.authorOriginal`), that
name holds an apostrophe. The browser ends the attribute there, and Vue,
compiling the page's template in the browser, meets an unterminated
string in the `v-bind` expression and does not mount the root that
holds it.

How much of the page goes depends on that root. The Default Theme makes
the comments section its own root, `<section id="public-comments" data-vue-root>`,
so only that section is lost. Eidos's root is the whole tab area, the
`<div class="article-tabs-wrapper" data-vue-root>` of
`components/article/tabs.blade`, so the tabs and everything in them are
lost.

Why Eidos does not use Blade's `@json`, which escapes the apostrophe:
the whole article page is printed by the layout as `{{ $slot }}`
(`components/layout/index.blade` line 84), and that echo runs
`ViewHelper::vueEscape()`, which wraps every `{{` and `}}` in
`<span v-pre>`. JSON with nested objects ends in `}}`, so the wrap
would land inside the attribute and break it (`pkp/pkp-lib#13151`).
Eidos's templates therefore print a bare `json_encode()` with each `{{`
and `}}` split by a space, and lost `@json`'s escaping on the way.

Reach:

- Every article with an "Author's Original" version among its published
  versions, current or earlier, since the list holds them all (code).
  "Version of Record" was walked and works.
- Other languages: on `main` only English ships the stage names and
  the display format. A translation, or a Custom Locale override, that
  puts an apostrophe in a stage name or in the format would break the
  page the same way (code).
- Eidos's `tab-metrics.blade` prints the usage chart's data the same
  way (`json_encode($metricsChartConfig)` into `v-bind='…'`). Its
  strings, the chart's month initials and "no statistics" message, hold
  no apostrophe in any shipped language today (code).
- Checked and escaping already: `submission/wizard.tpl`
  (`json_encode_html_attribute`), and Eidos's `tabs.blade`, `userLogin.blade`
  and `userLostPassword.blade` (`@json`). OMP and OPS show no public
  comments and have no Eidos theme (code).

## Proposed fix

Encode the attribute's JSON with the apostrophe escaped in all three
places, the way the code base already does for such attributes: the
Smarty modifier `json_encode_html_attribute`
(`PKPTemplateManager::smartyJsonEncodeHtmlAttribute()`, used by
`submission/wizard.tpl`) in the Default Theme, and in Eidos the flags
Blade's `@json` applies, keeping the `{{` split
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-original-article-comments-never-show/fix.diff)):

```diff
--- a/templates/frontend/objects/article_details.tpl
-        			<pkp-comments v-bind='{$userCommentsInitConfig|json_encode}'></pkp-comments>
+        			<pkp-comments v-bind='{$userCommentsInitConfig|json_encode_html_attribute}'></pkp-comments>
--- a/plugins/themes/eidos/templates/components/article/tab-comments.blade
-        $json = json_encode($userCommentsInitConfig);
+        $json = json_encode($userCommentsInitConfig, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT);
--- a/plugins/themes/eidos/templates/components/article/tab-metrics.blade
-        $json = json_encode($metricsChartConfig);
+        $json = json_encode($metricsChartConfig, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT);
```

The apostrophe reaches Vue as `\u0027` inside a JavaScript string,
which reads back as `'`, so the component gets the same data. The
`{{` split stays, for the reason in the Cause.

It was tried on `main`. With the fix in, step 7 shows "Article",
"Comments", "Metrics" and "Metadata", the "Comments" tab reading "There
are no comments on this publication yet." and "Sign in to leave a
comment", with no page error; under the Default Theme the section reads
"Comments on this publication", "Author's Original 1.0 (0)" and the
comment box. Article 17's page (Version of Record) reads the same with
the fix in and out under both themes.

**Alternatives:**

- Escape in `UserCommentComponent`: the data would be wrong for any
  caller that does not print it into an attribute (an API, a script
  block). The templates choose the quoting, so they escape for it.
- Double-quote the attribute and print `htmlspecialchars()` of the
  JSON: works, but follows neither pattern the code base already uses
  for these attributes.
- Rename the stage back to "Author Original": undoes
  `pkp/pkp-lib#13478`'s intent (the JAV name) and leaves the next
  apostrophe, in a translation, to break it again.

**What goes with it:**

- When `pkp/pkp-lib#13151` gives Blade a JSON directive that survives
  the echo filter, Eidos's two templates can use it instead.
- A test: under each theme, with public comments on, an article
  published as "Author's Original" shows its comments with no page
  error.

Small: three lines in one repository, following existing patterns, and
a test.

## Evidence

- Script:
  [`walk.js`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-original-article-comments-never-show/walk.js)
  (the steps, the Default Theme read after step 4 and the article 17
  control; `MODE=neighbour` reads article 17 under both themes without
  publishing submission 5, walked with the fix in and out), helpers in
  `lib.js` beside it:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/author-original-article-comments-never-show/walk.js`.
- Tips: OJS `main`
  [a3434179fb](https://github.com/pkp/ojs/commit/a3434179fbceb0d16c8ff947f8e15d23f4f16fbd)
  (lib/pkp
  [8b5643375d](https://github.com/pkp/pkp-lib/commit/8b5643375d69d94828b68ea5218b143fe85a478e));
  `stable-3_5_0`
  [de74352074](https://github.com/pkp/ojs/commit/de7435207456b8d4ef51ca1268f8d0cbc7e2d001)
  (lib/pkp ce61febf00); `stable-3_4_0`
  [792fe5d38b](https://github.com/pkp/ojs/commit/792fe5d38b112ddef71db1a96198601834eb5082)
  (lib/pkp c0bff44f51); `stable-3_3_0`
  [8c435cf489](https://github.com/pkp/ojs/commit/8c435cf48938fccb9bd6b69cee24c5efb2f7962a)
  (lib/pkp 1b0700cb7f). Dataset pkp/datasets 27ee8da6 (2026-12-13),
  PostgreSQL; nothing here depends on the database.
- 3.5 was walked with the same script: no "Comments" settings, no
  Eidos, no comments element on article 17. 3.4 and 3.3 (code): no
  `UserCommentComponent` in lib/pkp and no `pkp-comments` in
  `article_details.tpl` on `stable-3_4_0` and `stable-3_3_0`, and
  `plugins/themes/` holding only `default`.
- Code reads on `main` beyond the Cause's files: every shipped `.po`
  file for the stage names, the display format and the chart strings.
- Introduced: `git blame` on `article_details.tpl` line 299 and
  `tab-comments.blade` lines 4 and 8 gives the two commits in the
  header, both the lines' first versions. The rename is lib/pkp
  [d320cfe91d](https://github.com/pkp/pkp-lib/commit/d320cfe91d1a77c6e20e5db01847b95f6014126e)
  (for `pkp/pkp-lib#10669`, Kaitlin Newson); before it the Default
  Theme's comments showed on such articles (code; not walked on an
  older tip).
- Upstream (2026-12-14), pkp/pkp-lib, pkp/ojs and pkp/ui-library by
  the symptom's words and by `userCommentsInitConfig`,
  `UserCommentComponent`, `json_encode` with `v-bind`: `pkp/pkp-lib#13151`
  (open) is the `{{` problem the Eidos workaround answers, not this
  fault; `pkp/pkp-lib#11790` (closed) a wrong version number in the
  comments, not this fault.
- Unrelated and left out: the Eidos article page logs "PHP Warning:
  Undefined variable $citation" (and on article 17 "… $labelledBy")
  from compiled templates, with the fix in and out.
