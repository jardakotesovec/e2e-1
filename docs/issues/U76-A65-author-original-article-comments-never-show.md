# With public comments on, an article with an "Author's Original" version shows no comments, and under Eidos no abstract or tabs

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
- **Upstream** none found (2026-12-18)
- **Tracked in** spec U76 [A65](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a65), spec U14 [A26](https://github.com/pkp/e2e/blob/main/docs/specs/U14-reader-comments-and-moderation.md#a26)
- **Checked** 2026-12-18, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

With public comments on, a reader opening an article that has a
version published with the stage "Author's Original" (shown as
"Author's Original 1.0") gets a page whose script fails as it loads.
The apostrophe in the stage's English name sets it off, whether that
version is the article's only one or was published after a "Version of
Record"; a reader using the site in another language is not hit.

Under the Default Theme both comments blocks stay empty: nothing under
the abstract, and the sidebar's "Comments" block without "All Comments"
or "Sign in to leave a comment", so nobody can read the article's
comments, those approved on its earlier versions included, or leave
one. Under the Eidos theme the whole tab area stays
empty: no "Article" tab with the abstract, and no "Comments",
"Metrics" or "Metadata".

"Author's Original" is a stage the editor picks when publishing a
version; an article published without picking one is a "Version of
Record". Public comments and the Eidos theme are both new on `main`
and in no release; comments are off until a journal turns them on, and
Eidos until a journal chooses it.

## Impact

- **Lost.** Nothing stored: the comments are hidden, not deleted, and
  show again once the page is fixed. The galley files stay
  downloadable.
- **Who.** Every visitor using the site in English, signed in or not,
  on every article with a version published as "Author's Original",
  once the journal has turned public comments on.
- **Way round.** None for the reader. The journal can turn public
  comments off, which hides the comments everywhere.

Medium: only articles with an "Author's Original" version are hit, and
only with comments on. It would be high if every article were: a
translation that put an apostrophe in the version format
("{$stage} {$majorNumbering}.{$minorNumbering}") would break every
versioned article for readers in that language. No translation has
the format or the stage names today.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (`publicknowledge`, "Journal
  of Public Knowledge"). Public comments are off in it. Submission 5,
  "Genetic transformation of forest trees", waits in Production;
  article 17, "Antimicrobial, heavy metal resistance and plasmid profile
  of coliforms isolated from nosocomial infections in a hospital in
  Isfahan, Iran", is published as "Version of Record 1.0" with no
  comments.

A comment to read:

1. Sign in as `dbarnes` (Journal editor).
2. Settings › Website › "Content" › "Comments": tick "Enable Public
   Comments" and press "Save".
3. Open article 17's page, `/index.php/publicknowledge/en/article/view/17`,
   type "A comment on the Version of Record" in the box under "Version
   of Record 1.0 (0)" and press "Submit".
4. Content › Comments, tab "Hidden/Needs Approval": on the comment's
   row press "…" › "View Comment", then "Approve Comment".

An article published as "Author's Original":

5. Open submission 5, go to "Title & Abstract" under "Publication" and
   press "Publish". In "Review Publishing Details" choose "Author's
   Original (AO)" in "Publication Stage" and "Don't Assign To An Issue",
   press "Confirm", then "Publish" in the question ("The publication
   version is "Author's Original 1.0"").
6. Sign out. Open article 17's page, then article 5's,
   `/index.php/publicknowledge/en/article/view/5`.

**Expected:** on article 5, under the abstract, "Comments on this
publication" with a section headed "Author's Original 1.0 (0)" and "Sign in to
leave a comment"; in the sidebar, "Comments", "All Comments (0)" and
"Sign in to leave a comment".

**Observed:** the abstract, "Published", "Versions" "2026-12-18
(Author's Original 1.0)" and "Section" show, then the sidebar's heading
"Comments" with nothing under it, and nothing under the abstract where
the comments belong. The browser reports an uncaught page error as the
page loads:

```
Invalid or unexpected token
```

The page as the server sends it holds this element, whose
single-quoted attribute ends at the apostrophe of "Author's":

```
<pkp-comments v-bind='{"submissionId":5,"publications":[{"id":6,"version":"Author's Original 1.0","url":…}],…}'>
```

Control: article 17 shows "Comments on this publication", "Version of
Record 1.0 (1)", "Sign in to leave a comment" and the comment, and in
the sidebar "Comments", "All Comments (1)" and "Sign in to leave a
comment", with no page error.

A later "Author's Original" version:

7. Sign in as `dbarnes`. Open submission 17 and press "Create New
   Version" under "Publication"; press "Confirm" in its window.
8. On the new version's "Title & Abstract" press "Publish", choose
   "Author's Original (AO)" in "Publication Stage", leave the issue as
   it is (the article's "Vol. 1 No. 2 (2014)"), press "Confirm",
   then "Publish" in the question ("The publication version is
   "Author's Original 1.0"").
9. Sign out and open article 17's page.

**Expected:** the comment still under "Version of Record 1.0 (1)", a
section headed "Author's Original 1.0 (0)" beside it, and "All Comments (1)".

**Observed:** "Versions" lists "2026-12-08 (Version of Record 1.0)" and
"2026-12-18 (Author's Original 1.0)"; the comment, both comments blocks
and "All Comments (1)" are gone, the sidebar again showing "Comments"
alone, with the same page error.

Under the Eidos theme:

10. Sign in as `dbarnes`. Settings › Website › "Plugins": under "Theme
    Plugins" tick "Eidos". Then "Appearance" › "Theme": choose "Eidos"
    in "Theme" and press "Save".
11. Sign out and open article 5's page.

**Expected:** under the title and authors, the tabs "Article",
"Comments", "Metrics" and "Metadata", the first holding the abstract;
"Comments" holding "There are no comments on this publication yet." and
"Sign in to leave a comment".

**Observed:** no tabs and no abstract: the page shows the title, "Diaga
Diouf", "View author roles and details", "Share", "Version" "Author's
Original 1.0", "Version history", "Posted" and "Date submitted", and an
empty space where the tabs belong, with the same page error. The
element is `<pkp-comments-section v-bind='…'>`, cut at the same
apostrophe.

Control: article 1, "The Signalling Theory Dividends: A Review Of The
Literature And Empirical Evidence" ("Version of Record 1.0"), shows
"Article", "Comments", "Metrics" and "Metadata" under Eidos, its
"Comments" tab reading "There are no comments on this publication
yet." and "Sign in to leave a comment", with no error.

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
`Repo::publication()->getVersionString()`, which returns the
publication's `PublicationVersionInfo` as a string.
`PublicationVersionInfo::__toString()`
(`lib/pkp/classes/publication/helpers/PublicationVersionInfo.php`)
formats `publication.versionStage.display`
("{$stage} {$majorNumbering}.{$minorNumbering}") with the stage's name
from `VersionStage::label()`. Since `pkp/pkp-lib#10669` (PR
`pkp/pkp-lib#13478`, 2026-10-08) renamed "Author Original" to
"Author's Original" (`publication.versionStage.authorOriginal`), that
name holds an apostrophe. The browser ends the attribute there, and Vue,
compiling the page's template in the browser, meets an unterminated
string in the `v-bind` expression and does not mount the root that
holds it.

`VueRegistry.initVueFromAttributes()` (`lib/pkp/js/classes/VueRegistry.js`,
called by `js/load_frontend.js`) mounts every `[data-vue-root]` element
of the page in one `forEach`, with nothing around each `mount()`. The
error thrown at the comments element's root ends the loop, so that root
and every root after it on the page stay unmounted, while the roots
before it work.

Under the Default Theme the comments section is its own root,
`<section id="public-comments" data-vue-root>` (`article_details.tpl`
line 295). The sidebar's block is a second root after it,
`<section class="sub_item" data-vue-root>` (line 512) holding
`<pkp-scroll-to-comments>`, so it keeps only its plain heading
"Comments". Under Eidos the root is the whole tab area, the
`<div class="article-tabs-wrapper" data-vue-root>` of
`components/article/tabs.blade`, so the tabs and everything in them
are lost.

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
  versions, current or earlier, since `publications` lists them all: walked
  on an article published as "Author's Original" alone and on one with
  "Version of Record 1.0" then "Author's Original 1.0". An article whose
  versions are all "Version of Record" was walked and works.
- Under the Default Theme, a block a plugin prints after the comments
  through the `Templates::Article::Details` hook (`article_details.tpl`
  line 570) as a Vue root stays unmounted too: Crossref's Crossmark
  button and "Cited by" block, when the journal has them on (code).
- Other languages: the version name follows the reader's language,
  and on `main` only English has the stage names and the display
  format. Walked in French (`fr_CA`, the dataset's second language) on
  article 5: the version reads `##publication.versionStage.display##`
  (a missing translation, reported on its own as
  [pkp/e2e#228](https://github.com/pkp/e2e/issues/228)), the comments
  blocks mount and the page logs no error, under both themes. A
  translation, or a Custom Locale override, that puts an apostrophe in
  a stage name or in the format would break the page the same way
  (code).
- Eidos's `tab-metrics.blade` prints the usage chart's data the same
  way (`json_encode($metricsChartConfig)` into `v-bind='…'`). Its
  strings, the chart's month initials and "no statistics" message, hold
  no apostrophe in any shipped language today (code).
- Eidos's sidebar "Cite" button: `components/article/sidebar.blade`
  lines 39 to 43 print `json_encode($dialogConfig)` (the citation, so
  the article's title and authors' names) into `data-cite='…'` the same
  way, and `src/js/dialogTriggers.js` drops an attribute it cannot
  parse without an error, so a title or name with an apostrophe would
  leave "Cite" doing nothing (code). Not seen on screen: on the
  dataset install Eidos prints no "Cite" button at all, on submission
  6 ("… A Critique of Fogelin's Thesis on Deep Disagreement",
  published for the check) as on article 17, and the page logs "PHP
  Warning: Undefined variable $citation". The same flags would close
  it there once the button shows.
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
which reads back as `'`, so the component gets the same data.

It was tried on `main`: with the fix in, the Steps showed each
Expected, with no page error. Article 17's page with "Version of Record
1.0" alone reads the same with the fix in and out under both themes;
under the Default Theme its element differs in `/` no longer written
`\/` (and, since the modifier also sets `JSON_UNESCAPED_UNICODE`, in
non-ASCII letters written as they are rather than as `\u` escapes),
which JSON reads the same.

**Alternatives:**

- Escape in `UserCommentComponent`: the data would be wrong for any
  caller that does not print it into an attribute (an API, a script
  block). The templates choose the quoting, so they escape for it.
- Double-quote the attribute and print `htmlspecialchars()` of the
  JSON: works, but follows neither pattern the code base already uses
  for these attributes.
- Mount each root in `initVueFromAttributes()` inside its own
  `try`/`catch`: the sidebar block would come back, but the comments
  themselves would still not show. It is worth doing beside the fix (one
  broken root should not take the rest of the page), not instead of it.
- Rename the stage back to "Author Original": undoes
  `pkp/pkp-lib#10669`'s intent (the JAV name) and leaves the next
  apostrophe, in a translation, to break it again.

**What goes with it:**

- When `pkp/pkp-lib#13151` gives Blade a JSON directive that survives
  the echo filter, Eidos's two templates can use it instead.
- A test: under each theme, with public comments on, an article
  published as "Author's Original", and one with an approved comment on
  its "Version of Record" and a later "Author's Original" version, show
  both comments blocks and the comment with no page error.

Small: a few lines in one repository, following existing patterns,
and a test.

## Evidence

- Script:
  [`walk.js`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-original-article-comments-never-show/walk.js)
  (the Steps, with the article 17 and article 1 controls;
  `MODE=neighbour` reads article 17 signed out under both themes without
  publishing anything, walked with the fix in and out), helpers in
  `lib.js` beside it:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/author-original-article-comments-never-show/walk.js`.
  `MODE=extra` takes the French and "Cite" reads of the Cause's Reach.
- Tips (2026-12-18): OJS `main`
  [4c408499cf](https://github.com/pkp/ojs/commit/4c408499cfa940bfbf432b67dd13326b7f99511b)
  (lib/pkp
  [1053851c56](https://github.com/pkp/pkp-lib/commit/1053851c569232dcb9599011325cc42c55fe4121),
  ui-library e54cd430be); `stable-3_5_0`
  [e674e90135](https://github.com/pkp/ojs/commit/e674e90135adee7e0e0fd782dcedaaf91a72587c)
  (lib/pkp 9d0bd86381); `stable-3_4_0`
  [56a16de500](https://github.com/pkp/ojs/commit/56a16de500a09bad26c334bbdbe9d517c9ed7829)
  (lib/pkp c0bff44f51); `stable-3_3_0`
  [470a578c08](https://github.com/pkp/ojs/commit/470a578c08a46f7a0702154fc8d3bbbd65f57391)
  (lib/pkp 1b0700cb7f). Dataset pkp/datasets 4442b7e2 (2026-12-08),
  PostgreSQL; nothing here depends on the database.
- 3.5 was walked with the same script: Settings › Website has no
  "Content" tab (so no "Comments" setting), "Publish" opens the issue
  window with no "Publication Stage" list (nothing was published),
  "Theme Plugins" lists only "Default Theme", and article 17's page
  holds no comments element. 3.4 and 3.3 (code): no
  `UserCommentComponent` in lib/pkp and no `pkp-comments` in
  `article_details.tpl` on `stable-3_4_0` and `stable-3_3_0`, and
  `plugins/themes/` holding only `default`.
- Code reads on `main` beyond the Cause's files: every shipped `.po`
  file for the stage names, the display format and the chart strings;
  `VueRegistry.js` and `load_frontend.js` for the mount loop; every
  `data-vue-root` in the app's and its plugins' templates for the roots
  after the comments; Crossref's `CrossrefPlugin::displayCrossmarkButton()`
  and `CrossrefCitedBy::displayCitedByComponent()` for the
  `Templates::Article::Details` blocks (not walked: they need Crossref
  credentials).
- Introduced: `git blame` on `article_details.tpl` line 299 and
  `tab-comments.blade` lines 4 and 8 gives the two commits in the
  header, both the lines' first versions: they brought the unescaped
  attribute. The first apostrophe came with the rename, lib/pkp
  [d320cfe91d](https://github.com/pkp/pkp-lib/commit/d320cfe91d1a77c6e20e5db01847b95f6014126e)
  (PR `pkp/pkp-lib#13478` for issue `pkp/pkp-lib#10669`, Kaitlin
  Newson, 2026-10-08), so the fault shows from that date; before it the
  Default Theme's comments showed on such articles (code; not walked on
  an older tip).
- Upstream: `pkp/pkp-lib#13151` (open) is the `{{` problem the Eidos
  workaround answers, not this fault.
